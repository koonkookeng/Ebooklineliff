// SSOT — Persona-separated email + password signup / login.
// Canonical: apps/backend/src/modules/auth/services/password-auth.service.ts
// - Uses Node's built-in scrypt (no new dependency) with per-user salt.
// - Role is derived from the persona server-side (never trusted from client).
// - Admin signup is gated by an invite code (ADMIN_SIGNUP_INVITE_CODE).
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import {
  PasswordLoginInputSchema,
  PasswordRegisterInputSchema,
  PERSONA_HOME,
  PERSONA_ROLE_MAP,
  sanitizeNextPath,
  personaForRole,
  roleAllowedForPersona,
  type Persona,
  type WebAuthSessionResponse,
} from '@repo/shared';
import { PrismaService } from '../../../infra/database/prisma.service';
import { AuthService, type AuthRequestContext } from './auth.service';
import { WebAuthService } from './web-auth.service';

const scrypt = promisify(scryptCb) as (
  password: string,
  salt: string,
  keylen: number,
) => Promise<Buffer>;

const KEYLEN = 64;
const ADMIN_SIGNUP_INVITE_CODE =
  process.env.ADMIN_SIGNUP_INVITE_CODE ?? (process.env.NODE_ENV === 'production' ? null : 'ADMIN-DEMO-2026');

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex');
  const derived = await scrypt(password, salt, KEYLEN);
  return `scrypt$${salt}$${derived.toString('hex')}`;
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
}

export async function verifyPassword(password: string, stored: string | null | undefined): Promise<boolean> {
  if (!stored) return false;
  const parts = stored.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex || expectedHex.length !== KEYLEN * 2) return false;
  try {
    const derived = await scrypt(password, salt, KEYLEN);
    const expected = Buffer.from(expectedHex, 'hex');
    return expected.length === derived.length && timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

@Injectable()
export class PasswordAuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
    private readonly webAuth: WebAuthService,
  ) {}

  async register(rawInput: unknown, ctx: AuthRequestContext): Promise<WebAuthSessionResponse> {
    const parsed = PasswordRegisterInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.issues[0]?.message ?? 'Invalid registration input');
    }
    const input = parsed.data;

    if (input.persona === 'ADMIN') {
      const expected = process.env.ADMIN_SIGNUP_INVITE_CODE ?? ADMIN_SIGNUP_INVITE_CODE;
      if (!expected) throw new ForbiddenException('Admin signup is disabled');
      if (input.inviteCode !== expected) throw new ForbiddenException('Invalid admin invite code');
    }

    const tenantId = await this.webAuth.resolveTenantId(input.tenant);
    const existing = await this.prisma.user
      .findUnique({ where: { email: input.email } })
      .catch(() => null);
    if (existing) throw new ConflictException('Email is already registered');

    const role = PERSONA_ROLE_MAP[input.persona];
    const passwordHash = await hashPassword(input.password);

    let user: {
      id: string;
      displayName: string;
      avatarUrl: string | null;
      email: string | null;
      lineUserId: string | null;
      role: string;
      tenantId: string | null;
      walletBalance: unknown;
      rewardPoints: number;
      affiliateCode: string;
      createdAt: Date;
    };
    try {
      user = await this.prisma.user.create({
        data: {
          email: input.email,
          passwordHash,
          displayName: input.displayName,
          role,
          tenantId,
        },
      });
    } catch (err) {
      if (isUniqueError(err)) throw new ConflictException('Email is already registered');
      throw err;
    }

    await this.prisma.userTenantMapping
      .upsert({
        where: { userId_tenantId: { userId: user.id, tenantId } },
        update: { role },
        create: { userId: user.id, tenantId, role },
      })
      .catch(() => undefined);

    const session = await this.auth.createSessionForUser(
      toSessionUser(user),
      tenantId,
      ctx,
    );

    return this.toResponse(session, user, tenantId, input.persona, input.next, true);
  }

  async login(rawInput: unknown, ctx: AuthRequestContext): Promise<WebAuthSessionResponse> {
    const parsed = PasswordLoginInputSchema.safeParse(rawInput);
    if (!parsed.success) throw new BadRequestException('Invalid email or password');
    const input = parsed.data;

    const user = await this.prisma.user
      .findUnique({ where: { email: input.email } })
      .catch(() => null);
    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }
    let passwordOk = await verifyPassword(input.password, user.passwordHash);
    if (!passwordOk) {
      // Operator-password fallback (.env ADMIN_LOGIN_PASSWORD): the configured
      // super-admin mailbox may have been provisioned via Google/LINE OAuth and
      // therefore has no passwordHash — accept the env password for that one
      // account only and lazily persist its scrypt hash for later logins.
      const configuredEmail = (process.env.ADMIN_LOGIN_EMAIL ?? process.env.ADMIN_EMAIL ?? '')
        .trim()
        .toLowerCase();
      const configuredPassword = process.env.ADMIN_LOGIN_PASSWORD ?? '';
      if (
        configuredEmail &&
        configuredPassword.length >= 12 &&
        user.email?.toLowerCase() === configuredEmail &&
        timingSafeStringEqual(input.password, configuredPassword)
      ) {
        passwordOk = true;
        const hash = await hashPassword(input.password);
        await this.prisma.user
          .update({ where: { id: user.id }, data: { passwordHash: hash } })
          .catch(() => undefined);
        user.passwordHash = hash;
      }
    }
    if (!passwordOk) {
      throw new UnauthorizedException('Invalid email or password');
    }
    if (user.isFrozen) throw new ForbiddenException('Account is frozen');

    const tenantId = await this.webAuth.resolveTenantId(input.tenant);
    if (user.tenantId && user.tenantId !== tenantId) {
      throw new UnauthorizedException('Account does not belong to this tenant');
    }
    // Env-configured super admin (.env ADMIN_LOGIN_EMAIL): promote on sign-in
    // so the operator mailbox enters CLIENT/CREATOR/ADMIN with one identity.
    const configuredAdminEmail = (process.env.ADMIN_LOGIN_EMAIL ?? process.env.ADMIN_EMAIL ?? '')
      .trim()
      .toLowerCase();
    const configuredAdminRole = (process.env.ADMIN_LOGIN_ROLE ?? 'SUPER_ADMIN').trim().toUpperCase();
    if (
      configuredAdminEmail &&
      configuredAdminRole === 'SUPER_ADMIN' &&
      user.email?.toLowerCase() === configuredAdminEmail &&
      user.role !== 'SUPER_ADMIN'
    ) {
      user.role = 'SUPER_ADMIN';
      await this.prisma.user
        .update({ where: { id: user.id }, data: { role: 'SUPER_ADMIN' } })
        .catch(() => undefined);
      await this.prisma.userTenantMapping
        .upsert({
          where: { userId_tenantId: { userId: user.id, tenantId } },
          update: { role: 'SUPER_ADMIN' },
          create: { userId: user.id, tenantId, role: 'SUPER_ADMIN' },
        })
        .catch(() => undefined);
    }
    const session = await this.auth.createSessionForUser(
      toSessionUser(user),
      tenantId,
      ctx,
    );
    const persona = input.persona ?? personaForRole(user.role) ?? 'CLIENT';
    if (input.persona && !roleAllowedForPersona(user.role, input.persona)) {
      throw new ForbiddenException('Role cannot access this persona frontend');
    }
    return this.toResponse(session, user, tenantId, persona, input.next, false);
  }

  private toResponse(
    session: { accessToken: string; refreshToken: string; expiresIn: number; sessionId: string; user: { id: string; displayName: string; avatarUrl: string | null; email: string | null; role: string } },
    user: { id: string; displayName: string; avatarUrl: string | null; email: string | null; role: string },
    tenantId: string,
    persona: Persona,
    next: string | undefined,
    isNewUser: boolean,
  ): WebAuthSessionResponse {
    return {
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
      expiresIn: session.expiresIn,
      sessionId: session.sessionId,
      isNewUser,
      next: sanitizeNextPath(next, PERSONA_HOME[persona]),
      user: {
        id: session.user.id,
        displayName: session.user.displayName,
        avatarUrl: session.user.avatarUrl,
        email: session.user.email,
        role: session.user.role,
        tenantId,
      },
    };
  }
}

function isUniqueError(err: unknown): boolean {
  return !!err && typeof err === 'object' && (err as { code?: string }).code === 'P2002';
}

function toSessionUser(row: {
  id: string;
  displayName: string;
  avatarUrl: string | null;
  email: string | null;
  lineUserId: string | null;
  role: string;
  tenantId: string | null;
  walletBalance?: unknown;
  rewardPoints: number;
  affiliateCode: string;
  createdAt: Date;
}) {
  return {
    id: row.id,
    displayName: row.displayName,
    avatarUrl: row.avatarUrl,
    email: row.email,
    lineUserId: row.lineUserId,
    role: row.role,
    tenantId: row.tenantId,
    walletBalance:
      typeof row.walletBalance === 'number'
        ? row.walletBalance
        : (row.walletBalance as { toNumber?: () => number } | null)?.toNumber?.() ?? 0,
    rewardPoints: row.rewardPoints,
    affiliateCode: row.affiliateCode,
    createdAt: row.createdAt,
  };
}
