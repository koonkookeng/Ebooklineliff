// SSOT Phase 039/040/060 §8.1/§8.2 — shared reader page access (F-001/F-003)
// Canonical: apps/backend/src/modules/reader/reader-access.ts
// - One access decision for every reader chunk transport: optional validated
//   identity (Bearer or `__Host-` session token) + live entitlement ⇒ full
//   content; otherwise anonymous/unentitled callers are capped at
//   EbookDetail.previewPages (default 10).
// - Forensic identity is ALWAYS the validated subject, never a client header.
// - Structural ports keep this file tsx-importable (no Nest decorators).
import { ForbiddenException } from '@nestjs/common';
import { PREVIEW_EBOOK_DEFAULT_PAGES, isEbookPageAllowed } from '@repo/shared';

export interface ReaderAccessRequest {
  headers?: Record<string, string | undefined>;
  cookies?: Record<string, string | undefined>;
  user?: { id?: string };
}

export interface ReaderJwtPort {
  validate(token: string): Promise<{ sub: string }>;
}

export interface ReaderAccessDbPort {
  entitlement: {
    findFirst(a: unknown): Promise<{ id: string } | null>;
  };
  ebookDetail: {
    findUnique(a: unknown): Promise<{ previewPages: number } | null>;
  };
}

/** Optional identity: a valid token's subject, else null (never a header). */
export async function resolveOptionalUserId(
  jwt: ReaderJwtPort,
  req: ReaderAccessRequest,
): Promise<string | null> {
  if (req.user?.id) return req.user.id;
  const headers = req.headers ?? {};
  const auth = headers['authorization'] ?? headers['Authorization'];
  let token: string | undefined;
  if (typeof auth === 'string' && auth.startsWith('Bearer ') && auth.length > 12) {
    token = auth.slice('Bearer '.length);
  } else {
    const cookies = req.cookies ?? {};
    token = cookies['__Host-next-auth.session-token'] ?? cookies['__Host-session-token'];
  }
  if (!token) return null;
  try {
    return (await jwt.validate(token)).sub;
  } catch {
    return null;
  }
}

/**
 * Throws 403 PREVIEW_LIMIT_EXCEEDED when the caller may not read the page.
 * A live (non-expired) entitlement unlocks every page.
 */
export async function assertReaderPageAccess(
  db: ReaderAccessDbPort,
  userId: string | null,
  productId: string,
  pageNumber: number,
): Promise<void> {
  if (userId) {
    const entitlement = await db.entitlement
      .findFirst({
        where: {
          userId,
          productId,
          OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        },
        select: { id: true },
      })
      .catch(() => null);
    if (entitlement) return;
  }
  const detail = await db.ebookDetail
    .findUnique({ where: { productId }, select: { previewPages: true } })
    .catch(() => null);
  const maxPreviewPages = detail?.previewPages ?? PREVIEW_EBOOK_DEFAULT_PAGES;
  if (!isEbookPageAllowed(pageNumber, maxPreviewPages)) {
    throw new ForbiddenException({
      code: 'PREVIEW_LIMIT_EXCEEDED',
      message: `อ่านตัวอย่างได้ ${maxPreviewPages} หน้า กรุณาซื้อเพื่ออ่านต่อ`,
      maxAllowedPages: maxPreviewPages,
    });
  }
}
