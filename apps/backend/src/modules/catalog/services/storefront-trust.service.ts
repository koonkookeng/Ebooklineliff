// SSOT screenshot/0_home/home.md — Public storefront Trust & Payment Safety payload.
// Canonical: apps/backend/src/modules/catalog/services/storefront-trust.service.ts
// - Thin Frontend / SSOT: Live Compliance, slip approval stats (HR-06 ±5%) and
//   the receiving-bank whitelist are assembled here from real infrastructure
//   state + DB rows. Never returns account numbers, encrypted blobs, phone
//   numbers or any admin-only fields (PDPA-masked projection only).
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infra/database/prisma.service';
import { GoLiveAuditService } from '../../health/go-live-audit.service';
import {
  SLIP_MAX_SHORTFALL_RATIO,
  SLIP_VERIFY_BUDGET_MS,
  StorefrontTrustSchema,
  maskAccountNumber,
  type StorefrontComplianceBadge,
  type StorefrontReceivingBank,
  type StorefrontSlipStats,
  type StorefrontTrust,
} from '@repo/shared';

const BANK_NAMES: Record<string, string> = {
  KBANK: 'ธนาคารกสิกรไทย',
  SCB: 'ธนาคารไทยพาณิชย์',
  BBL: 'ธนาคารกรุงเทพ',
  KTB: 'ธนาคารกรุงไทย',
  BAY: 'ธนาคารกรุงศรีอยุธยา',
  TTB: 'ธนาคารทหารไทยธนชาต',
  GSB: 'ธนาคารออมสิน',
  PROMPTPAY: 'พร้อมเพย์',
};

interface ReceivingBankSafeRow {
  id: string;
  bankCode: string;
  accountNumberLast4: string;
  accountNameTh: string;
  promptPayId: string | null;
  isPrimary: boolean;
}

interface SlipLogRow {
  decision?: string | null;
}

interface ReadinessSnapshot {
  status: string;
  database?: { up?: boolean };
  redis?: { up?: boolean };
  r2?: { up?: boolean };
  checkedAt?: string;
}

@Injectable()
export class StorefrontTrustService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly goLive?: GoLiveAuditService,
  ) {}

  private async resolveTenantId(identifier: string): Promise<string> {
    const tenantApi = (this.prisma as unknown as {
      tenant?: { findUnique: (args: unknown) => Promise<{ id: string } | null> };
    }).tenant;
    if (!tenantApi) return identifier;
    const byId = await tenantApi.findUnique({ where: { id: identifier } }).catch(() => null);
    if (byId) return byId.id;
    const bySlug = await tenantApi.findUnique({ where: { slug: identifier } }).catch(() => null);
    return bySlug?.id ?? identifier;
  }

  private async loadReadiness(): Promise<ReadinessSnapshot> {
    if (!this.goLive) return { status: 'DEGRADED', checkedAt: new Date().toISOString() };
    try {
      return (await this.goLive.readiness()) as ReadinessSnapshot;
    } catch {
      return { status: 'DEGRADED', checkedAt: new Date().toISOString() };
    }
  }

  private async loadBanks(tenantId: string): Promise<StorefrontReceivingBank[]> {
    const bankApi = (this.prisma as unknown as {
      receivingBankAccount?: {
        findMany: (args: unknown) => Promise<ReceivingBankSafeRow[]>;
      };
    }).receivingBankAccount;
    if (!bankApi?.findMany) return [];
    const rows = await bankApi
      .findMany({
        where: { tenantId, isActive: true, slipVerifyEnabled: true },
        orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
        select: {
          id: true,
          bankCode: true,
          accountNumberLast4: true,
          accountNameTh: true,
          promptPayId: true,
          isPrimary: true,
        },
      })
      .catch(() => []);
    return rows.map((row) => {
      const last4 = String(row.accountNumberLast4 ?? '').replace(/\D/g, '').slice(-4);
      const maskedLast4 = last4 ? `****${last4}` : '****';
      const promptPayDigits = row.promptPayId ? maskAccountNumber(row.promptPayId) : null;
      return {
        id: row.id,
        bankCode: row.bankCode,
        bankName: BANK_NAMES[row.bankCode] ?? row.bankCode,
        maskedAccountNumber: maskedLast4,
        accountNameTh: row.accountNameTh,
        promptPayIdMasked: promptPayDigits ? `****${promptPayDigits.slice(-4)}` : null,
        isPrimary: row.isPrimary,
      };
    });
  }

  private async loadSlipLogs(tenantId: string): Promise<SlipLogRow[]> {
    const client = this.prisma as unknown as {
      order?: {
        findMany: (args: unknown) => Promise<Array<{ id: string }>>;
      };
      slipVerificationLog?: {
        findMany: (args: unknown) => Promise<SlipLogRow[]>;
      };
    };
    if (!client.slipVerificationLog?.findMany) return [];
    let orderFilter: Record<string, unknown> = {};
    if (client.order?.findMany) {
      const orders = await client.order
        .findMany({ where: { tenantId }, select: { id: true }, take: 2000 })
        .catch(() => []);
      const ids = orders.map((order) => order.id).filter(Boolean);
      orderFilter = { orderId: { in: ids } };
      if (ids.length === 0) return [];
    }
    return client.slipVerificationLog
      .findMany({
        where: orderFilter,
        select: { decision: true },
        orderBy: { createdAt: 'desc' },
        take: 5000,
      })
      .catch(() => []);
  }

  async getTrust(tenantIdentifier: string): Promise<StorefrontTrust> {
    const resolved = await this.resolveTenantId(tenantIdentifier?.trim() || 'default');
    const [readiness, banks, logs] = await Promise.all([
      this.loadReadiness(),
      this.loadBanks(resolved),
      this.loadSlipLogs(resolved),
    ]);

    const dbUp = readiness.database?.up === true;
    const redisUp = readiness.redis?.up === true;
    const r2Up = readiness.r2?.up === true;
    const healthy = readiness.status !== 'CRITICAL_FAILURE';

    const badges: StorefrontComplianceBadge[] = [
      {
        key: 'pdpa_redaction',
        label: 'PDPA Redaction Active',
        active: true,
        detail: 'เลขบัญชีและข้อมูลส่วนบุคคลถูกปิดบังทุกจุด',
      },
      {
        key: 'cleared_order_rule3',
        label: 'Cleared Order Rule 3',
        active: healthy && dbUp,
        detail: 'คำสั่งซื้อที่ชำระแล้วปลดล็อกสิทธิ์ตามกฎระบบ',
      },
      {
        key: 'verified_storefront',
        label: 'Verified Storefront',
        active: healthy,
        detail: 'หน้าร้านเชื่อมต่อระบบจริงแบบเรียลไทม์',
      },
    ];

    let autoApproved = 0;
    let graceApproved = 0;
    let rejected = 0;
    for (const log of logs) {
      if (log.decision === 'AUTO_APPROVED') autoApproved++;
      else if (log.decision === 'APPROVED_BY_GRACE') graceApproved++;
      else if (log.decision === 'REJECTED') rejected++;
    }
    const totalChecked = logs.length;
    const approved = autoApproved + graceApproved;
    const autoApprovalRate =
      totalChecked > 0 ? Math.round((approved / totalChecked) * 1000) / 10 : null;
    const shortfallPct = Math.round(SLIP_MAX_SHORTFALL_RATIO * 100);
    const slipApproval: StorefrontSlipStats = {
      policyCode: 'HR-06',
      shortfallTolerancePct: shortfallPct,
      hr06Label: `HR-06 (±${shortfallPct}%)`,
      totalChecked,
      autoApproved,
      graceApproved,
      rejected,
      autoApprovalRate,
      avgVerificationLabel: SLIP_VERIFY_BUDGET_MS <= 120_000 ? '< 2 นาที' : `${Math.ceil(SLIP_VERIFY_BUDGET_MS / 60_000)} นาที`,
      verifyBudgetMs: SLIP_VERIFY_BUDGET_MS,
      updatedAt: new Date().toISOString(),
    };

    return StorefrontTrustSchema.parse({
      tenantId: resolved,
      liveCompliance: {
        status: readiness.status ?? 'DEGRADED',
        checkedAt: readiness.checkedAt ?? new Date().toISOString(),
        badges,
        checks: { database: dbUp, redis: redisUp, r2: r2Up },
      },
      slipApproval,
      receivingBanks: {
        activeCount: banks.length,
        syncedAt: new Date().toISOString(),
        accounts: banks,
      },
    });
  }
}
