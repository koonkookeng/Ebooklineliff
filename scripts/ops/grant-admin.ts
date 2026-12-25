// SSOT Phase 131 / Phase 143 companion — grant an existing account an admin role
// Canonical: scripts/ops/grant-admin.ts
// - The auth engine provisions every new Google/LINE/email user as MEMBER; the
//   admin console requires a console role (SUPER_ADMIN/FINANCE_ADMIN/SUPPORT_STAFF).
//   This operator script promotes a user AFTER their first sign-in (the User row
//   must exist) and prints the re-login step so the new role reaches the JWT.
// - Safe by construction: refuses unknown emails, only accepts real UserRole
//   values, and supports --dry-run.
// - Usage:
//     node node_modules/tsx/dist/cli.mjs scripts/ops/grant-admin.ts \
//       --email koonkookeng@gmail.com --role SUPER_ADMIN [--dry-run]
//   Or set ADMIN_LOGIN_EMAIL / ADMIN_LOGIN_ROLE in .env and run without flags.
import { PrismaClient } from '@prisma/client';
import { ADMIN_CONSOLE_ROLES as CONSOLE_ROLES } from '@repo/shared';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

export const ADMIN_ROLES = ['SUPER_ADMIN', 'FINANCE_ADMIN', 'SUPPORT_STAFF', 'CONTENT_MODERATOR'] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];

export interface GrantArgs {
  email: string | null;
  role: AdminRole;
  dryRun: boolean;
}

/** Minimal .env reader (the ops script runs outside the Nest bootstrap). */
export function envFromFile(key: string, file = '.env'): string | undefined {
  if (!existsSync(file)) return undefined;
  const line = readFileSync(file, 'utf8')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find((l) => l.startsWith(`${key}=`));
  if (!line) return undefined;
  return line
    .slice(key.length + 1)
    .trim()
    .replace(/^["']|["']$/g, '');
}

export function normalizeAdminEmail(email: string | null | undefined): string | null {
  const normalized = (email ?? '').trim().toLowerCase();
  return normalized.includes('@') ? normalized : null;
}

export function isAdminRole(value: string | undefined): value is AdminRole {
  return !!value && (ADMIN_ROLES as readonly string[]).includes(value);
}

export function parseGrantArgs(
  argv: string[],
  env: Record<string, string | undefined> = process.env,
): GrantArgs {
  const flag = (name: string): string | undefined => {
    const i = argv.indexOf(`--${name}`);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const email = normalizeAdminEmail(flag('email') ?? env['ADMIN_LOGIN_EMAIL']);
  const role = flag('role') ?? env['ADMIN_LOGIN_ROLE'] ?? 'SUPER_ADMIN';
  if (!isAdminRole(role)) {
    throw new Error(`Invalid role "${role}". Expected one of: ${ADMIN_ROLES.join(', ')}`);
  }
  return { email, role, dryRun: argv.includes('--dry-run') };
}

async function main(): Promise<void> {
  const args = parseGrantArgs(process.argv.slice(2));
  if (!args.email) {
    throw new Error('Missing admin email: pass --email or set ADMIN_LOGIN_EMAIL in .env');
  }
  const databaseUrl = process.env.DATABASE_URL ?? envFromFile('DATABASE_URL');
  if (!databaseUrl) throw new Error('DATABASE_URL is required');
  process.env.DATABASE_URL = databaseUrl;

  const prisma = new PrismaClient();
  try {
    const user = await prisma.user.findFirst({
      where: { email: { equals: args.email, mode: 'insensitive' } },
      select: { id: true, email: true, role: true, displayName: true, tenantId: true },
    });
    if (!user) {
      throw new Error(
        `No user with email ${args.email}. Sign in once with Google first so the account is provisioned, then re-run.`,
      );
    }
    if (user.role === args.role) {
      console.log(`[grant-admin] ${args.email} already ${args.role} (userId ${user.id})`);
    } else if (args.dryRun) {
      console.log(`[grant-admin] DRY RUN: ${args.email} ${user.role} -> ${args.role} (userId ${user.id})`);
    } else {
      await prisma.user.update({ where: { id: user.id }, data: { role: args.role } });
      // Keep the tenant-scoped mapping in sync so tenant-role checks agree
      // with the JWT role (User.role).
      if (user.tenantId) {
        await prisma.userTenantMapping
          .upsert({
            where: { userId_tenantId: { userId: user.id, tenantId: user.tenantId } },
            update: { role: args.role },
            create: { userId: user.id, tenantId: user.tenantId, role: args.role },
          })
          .catch(() => undefined);
      }
      console.log(`[grant-admin] ${args.email} ${user.role} -> ${args.role} (userId ${user.id})`);
    }
    console.log(
      '[grant-admin] Sign out and sign in again (the role is embedded in the JWT/session cookie),',
    );
    if (!(CONSOLE_ROLES as readonly string[]).includes(args.role)) {
      console.log(
        `[grant-admin] NOTE: ${args.role} is not in the admin console allow-list (${CONSOLE_ROLES.join(', ')}); the console will reject it.`,
      );
    }
    console.log(
      '[grant-admin] then open /login?tenant=<tenant-slug>&next=/admin (or /admin/users).',
    );
  } finally {
    await prisma.$disconnect();
  }
}

if (process.argv[1] && /(^|\/)grant-admin\.(ts|js|mjs|cjs)$/.test(process.argv[1])) {
  main().catch((err) => {
    console.error(`[grant-admin] ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  });
}
