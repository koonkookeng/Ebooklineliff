// SSOT Phase 153 §2.1/§5.1/§8 — Receiving bank registry service.
// Canonical: apps/backend/src/modules/bank-account/receiving-bank.service.ts
// - The plain account number is encrypted (AES-256-GCM via FieldEncryptionService)
//   and only a peppered blind index + last4 are queryable.
// - Every mutation writes an immutable BankAccountChangeAudit row and busts the
//   tenant whitelist cache, so checkout QR and slip verification share one SSOT.
// - Narrow structural ports keep the service unit-testable without Postgres.
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  RECEIVING_BANKS_CACHE_TTL_SEC,
  ReceivingBankAccountInputSchema,
  ReceivingBankAccountViewSchema,
  ReceivingBankWhitelistSchema,
  maskAccountNumber,
  maskedNameMatches,
  normalizeAccountDigits,
  receivingBanksCacheKey,
  type ReceivingBankAccountView,
  type ReceivingBankWhitelist,
  type ReceivingBankWhitelistEntry,
} from '@repo/shared';

// ---------------------------------------------------------------------------
// Ports (implemented by Prisma / Redis / FieldEncryptionService in the module)
// ---------------------------------------------------------------------------

export interface ReceivingBankCryptoPort {
  encrypt(plainText: string): { ciphertext: string; iv: string; authTag: string; keyVersion: number };
  decrypt(envelope: unknown): string;
  blindIndex(value: string): string;
}

export interface ReceivingBankCachePort {
  get(key: string): Promise<string | null>;
  setex(key: string, ttlSeconds: number, value: string): Promise<void>;
  del(...keys: string[]): Promise<void>;
}

export interface ReceivingBankRow {
  id: string;
  tenantId: string;
  bankCode: string;
  accountNumberEnc: string;
  accountNumberLast4: string;
  accountNumberHash: string;
  accountNameTh: string;
  accountNameEn: string | null;
  nameAliases: string[];
  promptPayId: string | null;
  promptPayType: string | null;
  isPrimary: boolean;
  isActive: boolean;
  slipVerifyEnabled: boolean;
  maxShortfallRatio: unknown;
  createdByAdminId: string;
  updatedByAdminId: string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
}

interface ReceivingBankTablePort {
  findMany(args: unknown): Promise<ReceivingBankRow[]>;
  findUnique(args: unknown): Promise<ReceivingBankRow | null>;
  upsert(args: unknown): Promise<ReceivingBankRow>;
  update(args: unknown): Promise<ReceivingBankRow>;
  updateMany(args: unknown): Promise<{ count: number }>;
}

interface BankAuditTablePort {
  create(args: unknown): Promise<unknown>;
}

export interface ReceivingBankTxPort {
  receivingBankAccount: ReceivingBankTablePort;
  bankAccountChangeAudit: BankAuditTablePort;
}

export interface ReceivingBankPrismaPort extends ReceivingBankTxPort {
  $transaction<T>(fn: (tx: ReceivingBankTxPort) => Promise<T>): Promise<T>;
}

export interface AdminActor {
  adminId: string;
  role: string;
  mfaVerified: boolean;
}

export interface DryRunMatchResult {
  matched: boolean;
  accountId: string | null;
  bankCodeMatched: boolean;
  accountMatched: boolean;
  nameMatched: boolean;
  reasons: string[];
}

const WRITE_ROLES = new Set(['SUPER_ADMIN', 'FINANCE_ADMIN']);
const MASK_REVEAL_ROLES = new Set(['SUPER_ADMIN']);

function numeric(value: unknown): number {
  if (typeof value === 'number') return value;
  if (value !== null && typeof value === 'object' && 'toNumber' in value) {
    try {
      return (value as { toNumber(): number }).toNumber();
    } catch {
      return 0;
    }
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function iso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

@Injectable()
export class ReceivingBankService {
  constructor(
    private readonly prisma: ReceivingBankPrismaPort,
    private readonly cache: ReceivingBankCachePort,
    private readonly crypto: ReceivingBankCryptoPort,
  ) {}

  private assertWriter(actor: AdminActor): void {
    if (!WRITE_ROLES.has(actor.role)) {
      throw new ForbiddenException('Receiving bank management requires a finance admin role');
    }
  }

  private toView(row: ReceivingBankRow): ReceivingBankAccountView {
    return ReceivingBankAccountViewSchema.parse({
      id: row.id,
      tenantId: row.tenantId,
      bankCode: row.bankCode,
      maskedAccountNumber: `****${row.accountNumberLast4}`,
      accountNumberLast4: row.accountNumberLast4,
      accountNameTh: row.accountNameTh,
      accountNameEn: row.accountNameEn,
      nameAliases: row.nameAliases,
      promptPayId: row.promptPayId,
      promptPayType: row.promptPayType,
      isPrimary: row.isPrimary,
      isActive: row.isActive,
      slipVerifyEnabled: row.slipVerifyEnabled,
      maxShortfallRatio: numeric(row.maxShortfallRatio),
      updatedAt: iso(row.updatedAt),
    });
  }

  private auditShape(row: ReceivingBankRow): Record<string, unknown> {
    return {
      id: row.id,
      tenantId: row.tenantId,
      bankCode: row.bankCode,
      accountNumberLast4: row.accountNumberLast4,
      accountNameTh: row.accountNameTh,
      isPrimary: row.isPrimary,
      isActive: row.isActive,
      slipVerifyEnabled: row.slipVerifyEnabled,
      maxShortfallRatio: numeric(row.maxShortfallRatio),
    };
  }

  /** Bust the tenant whitelist cache (target: effective within 500ms). */
  async invalidate(tenantId: string): Promise<void> {
    await this.cache.del(receivingBanksCacheKey(tenantId)).catch(() => undefined);
  }

  async upsert(raw: unknown, actor: AdminActor): Promise<ReceivingBankAccountView> {
    this.assertWriter(actor);
    const parsed = ReceivingBankAccountInputSchema.safeParse(raw);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.issues.map((issue) => issue.message).join('; '));
    }
    const input = parsed.data;
    if (input.isPrimary && !actor.mfaVerified) {
      throw new ForbiddenException('MFA is required to set or change the primary receiving bank');
    }
    const digits = normalizeAccountDigits(input.accountNumber);
    if (digits.length < 8) throw new BadRequestException('Invalid bank account number');

    const accountNumberHash = this.crypto.blindIndex(digits);
    const envelope = this.crypto.encrypt(digits);
    const id = input.id ?? randomUUID();

    const saved = await this.prisma.$transaction(async (tx) => {
      const before = input.id
        ? await tx.receivingBankAccount.findUnique({ where: { id } })
        : null;
      if (input.id && !before) throw new NotFoundException('Receiving bank account not found');
      if (before && before.tenantId !== input.tenantId) {
        throw new ForbiddenException('Receiving bank account belongs to another tenant');
      }
      const duplicates = await tx.receivingBankAccount.findMany({
        where: {
          tenantId: input.tenantId,
          accountNumberHash,
          ...(input.id ? { id: { not: input.id } } : {}),
        },
        take: 1,
      });
      if (duplicates.length > 0) {
        throw new BadRequestException('This bank account already exists for the tenant');
      }
      if (input.isPrimary) {
        await tx.receivingBankAccount.updateMany({
          where: { tenantId: input.tenantId, isPrimary: true },
          data: { isPrimary: false },
        });
      }
      const savedRow = await tx.receivingBankAccount.upsert({
        where: { id },
        create: {
          id,
          tenantId: input.tenantId,
          bankCode: input.bankCode,
          accountNumberEnc: JSON.stringify(envelope),
          accountNumberLast4: digits.slice(-4),
          accountNumberHash,
          accountNameTh: input.accountNameTh,
          accountNameEn: input.accountNameEn ?? null,
          nameAliases: input.nameAliases,
          promptPayId: input.promptPayId ?? null,
          promptPayType: input.promptPayType ?? null,
          isPrimary: input.isPrimary,
          isActive: input.isActive,
          slipVerifyEnabled: input.slipVerifyEnabled,
          maxShortfallRatio: input.maxShortfallRatio,
          createdByAdminId: actor.adminId,
          updatedByAdminId: null,
        },
        update: {
          bankCode: input.bankCode,
          accountNumberEnc: JSON.stringify(envelope),
          accountNumberLast4: digits.slice(-4),
          accountNumberHash,
          accountNameTh: input.accountNameTh,
          accountNameEn: input.accountNameEn ?? null,
          nameAliases: input.nameAliases,
          promptPayId: input.promptPayId ?? null,
          promptPayType: input.promptPayType ?? null,
          isPrimary: input.isPrimary,
          isActive: input.isActive,
          slipVerifyEnabled: input.slipVerifyEnabled,
          maxShortfallRatio: input.maxShortfallRatio,
          updatedByAdminId: actor.adminId,
        },
      });
      const action = !before
        ? 'CREATED'
        : input.isPrimary && !before.isPrimary
          ? 'PRIMARY_SWITCHED'
          : before.isActive && !input.isActive
            ? 'DEACTIVATED'
            : !before.isActive && input.isActive
              ? 'ACTIVATED'
              : 'UPDATED';
      await tx.bankAccountChangeAudit.create({
        data: {
          receivingBankAccountId: savedRow.id,
          tenantId: input.tenantId,
          action,
          actorAdminId: actor.adminId,
          beforeJson: before ? this.auditShape(before) : null,
          afterJson: this.auditShape(savedRow),
        },
      });
      return savedRow;
    });

    await this.invalidate(input.tenantId);
    return this.toView(saved);
  }

  async list(tenantId: string): Promise<ReceivingBankAccountView[]> {
    if (!tenantId) throw new BadRequestException('tenantId is required');
    const rows = await this.prisma.receivingBankAccount.findMany({
      where: { tenantId },
      orderBy: [{ isPrimary: 'desc' }, { createdAt: 'desc' }],
    });
    return rows.map((row) => this.toView(row));
  }

  async setActive(id: string, isActive: boolean, actor: AdminActor): Promise<ReceivingBankAccountView> {
    this.assertWriter(actor);
    const row = await this.prisma.receivingBankAccount.findUnique({ where: { id } });
    if (!row) throw new NotFoundException('Receiving bank account not found');
    const saved = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.receivingBankAccount.update({ where: { id }, data: { isActive, updatedByAdminId: actor.adminId } });
      await tx.bankAccountChangeAudit.create({
        data: {
          receivingBankAccountId: id,
          tenantId: row.tenantId,
          action: isActive ? 'ACTIVATED' : 'DEACTIVATED',
          actorAdminId: actor.adminId,
          beforeJson: this.auditShape(row),
          afterJson: this.auditShape(updated),
        },
      });
      return updated;
    });
    await this.invalidate(row.tenantId);
    return this.toView(saved);
  }

  async setPrimary(id: string, actor: AdminActor): Promise<ReceivingBankAccountView> {
    this.assertWriter(actor);
    if (!actor.mfaVerified) throw new ForbiddenException('MFA is required to switch the primary receiving bank');
    const row = await this.prisma.receivingBankAccount.findUnique({ where: { id } });
    if (!row) throw new NotFoundException('Receiving bank account not found');
    if (!row.isActive) throw new BadRequestException('An inactive account cannot become primary');
    const saved = await this.prisma.$transaction(async (tx) => {
      await tx.receivingBankAccount.updateMany({ where: { tenantId: row.tenantId, isPrimary: true }, data: { isPrimary: false } });
      const updated = await tx.receivingBankAccount.update({ where: { id }, data: { isPrimary: true, updatedByAdminId: actor.adminId } });
      await tx.bankAccountChangeAudit.create({
        data: {
          receivingBankAccountId: id,
          tenantId: row.tenantId,
          action: 'PRIMARY_SWITCHED',
          actorAdminId: actor.adminId,
          beforeJson: this.auditShape(row),
          afterJson: this.auditShape(updated),
        },
      });
      return updated;
    });
    await this.invalidate(row.tenantId);
    return this.toView(saved);
  }

  /** SSOT read used by checkout QR generation and slip verification. */
  async resolveWhitelist(tenantId: string): Promise<ReceivingBankWhitelist> {
    const cacheKey = receivingBanksCacheKey(tenantId);
    const cached = await this.cache.get(cacheKey).catch(() => null);
    if (cached) {
      try {
        const parsed = ReceivingBankWhitelistSchema.safeParse(JSON.parse(cached));
        if (parsed.success && parsed.data.tenantId === tenantId) return parsed.data;
      } catch {
        // Corrupt cache entry: fall through to PostgreSQL.
      }
    }
    const rows = await this.prisma.receivingBankAccount.findMany({
      where: { tenantId, isActive: true, slipVerifyEnabled: true },
      orderBy: [{ isPrimary: 'desc' }],
    });
    const accounts: ReceivingBankWhitelistEntry[] = rows.map((row) => ({
      id: row.id,
      bankCode: row.bankCode as ReceivingBankWhitelistEntry['bankCode'],
      accountNumberHash: row.accountNumberHash,
      accountNumberLast4: row.accountNumberLast4,
      names: [row.accountNameTh, ...(row.accountNameEn ? [row.accountNameEn] : []), ...row.nameAliases],
      promptPayId: row.promptPayId,
      maxShortfallRatio: numeric(row.maxShortfallRatio),
    }));
    const whitelist: ReceivingBankWhitelist = {
      tenantId,
      syncedAt: new Date().toISOString(),
      accounts,
    };
    await this.cache
      .setex(cacheKey, RECEIVING_BANKS_CACHE_TTL_SEC, JSON.stringify(whitelist))
      .catch(() => undefined);
    return whitelist;
  }

  async whitelistStatus(tenantId: string): Promise<{ tenantId: string; activeCount: number; syncedAt: string }> {
    const whitelist = await this.resolveWhitelist(tenantId);
    return { tenantId, activeCount: whitelist.accounts.length, syncedAt: whitelist.syncedAt };
  }

  /** Customer-safe projection for the LIFF checkout (never the account number). */
  async listPublicActive(tenantId: string): Promise<
    Array<{ id: string; bankCode: string; maskedAccountNumber: string; accountNameTh: string; promptPayId: string | null; isPrimary: boolean }>
  > {
    const rows = await this.prisma.receivingBankAccount.findMany({
      where: { tenantId, isActive: true, slipVerifyEnabled: true },
      orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
    });
    return rows.map((row) => ({
      id: row.id,
      bankCode: row.bankCode,
      maskedAccountNumber: `****${row.accountNumberLast4}`,
      accountNameTh: row.accountNameTh,
      promptPayId: row.promptPayId,
      isPrimary: row.isPrimary,
    }));
  }

  /** Dry-run matcher: validates the account/name pair before saving. */
  async dryRunMatch(
    tenantId: string,
    raw: { bankCode?: string; accountNumber: string; accountName: string },
  ): Promise<DryRunMatchResult> {
    const whitelist = await this.resolveWhitelist(tenantId);
    const digits = normalizeAccountDigits(raw.accountNumber ?? '');
    if (digits.length < 4) throw new BadRequestException('accountNumber is required');
    const hash = this.crypto.blindIndex(digits);
    for (const entry of whitelist.accounts) {
      const accountMatched = entry.accountNumberHash === hash || entry.accountNumberLast4 === digits.slice(-4);
      const bankCodeMatched = !raw.bankCode || entry.bankCode === raw.bankCode;
      const nameMatched =
        maskedNameMatches(raw.accountName ?? '', entry.names) ||
        entry.names.some((name) => maskedNameMatches(name, [raw.accountName ?? '']));
      if (accountMatched && bankCodeMatched) {
        const reasons: string[] = [];
        if (!nameMatched) reasons.push('NAME_MISMATCH');
        return { matched: true, accountId: entry.id, bankCodeMatched, accountMatched, nameMatched, reasons };
      }
    }
    return {
      matched: false,
      accountId: null,
      bankCodeMatched: false,
      accountMatched: false,
      nameMatched: false,
      reasons: ['NO_ACCOUNT_MATCH'],
    };
  }

  /** MASK_REVEAL is SUPER_ADMIN only; the plain number never leaves the server otherwise. */
  async revealAccount(id: string, actor: AdminActor): Promise<{ id: string; accountNumber: string; maskedAccountNumber: string }> {
    if (!MASK_REVEAL_ROLES.has(actor.role)) {
      throw new ForbiddenException('MASK_REVEAL requires SUPER_ADMIN');
    }
    const row = await this.prisma.receivingBankAccount.findUnique({ where: { id } });
    if (!row) throw new NotFoundException('Receiving bank account not found');
    let envelope: unknown;
    try {
      envelope = JSON.parse(row.accountNumberEnc);
    } catch {
      throw new InternalServerErrorException('Stored bank account is corrupted');
    }
    const digits = this.crypto.decrypt(envelope);
    return { id, accountNumber: digits, maskedAccountNumber: maskAccountNumber(digits) };
  }
}
