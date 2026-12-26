// SSOT Phase 021 — LINE LIFF Auth Service (ID Token verification + JWT issuance)
// Canonical: apps/backend/src/modules/auth/liff-auth.service.ts
// (legacy src/backend/modules/auth/liff-auth.service.ts)
// - Zero new deps: global fetch (LineOAuthAdapter) + AuthService provisioning
//   engine + Prisma SSOT User model.
// - Uses the SAME identity convergence + session factory as web OAuth, so one
//   LINE account maps to one User row whether it signs in from the rich-menu
//   LIFF auto-login or from the /login/client LINE web button. Issues both an
//   access token and a refresh token (HttpOnly cookies set by the frontend BFF).
// - Tenant identifier (slug like `default`, or UUID) is resolved to Tenant.id.
import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../../infra/database/prisma.service';
import { AuthService, type AuthRequestContext } from './services/auth.service';
import { WebAuthService } from './services/web-auth.service';
import { LineOAuthAdapter, type LineProfile } from './adapters/line-oauth.adapter';
import { resolveRoleLanding, type LiffAuthHandshake, type LiffAuthResponse } from '@repo/shared';

export interface LiffSessionResponse extends LiffAuthResponse {
  refreshToken: string;
  sessionId: string;
  next: string;
}

@Injectable()
export class LiffAuthService {
  private readonly logger = new Logger(LiffAuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
    private readonly webAuth: WebAuthService,
    private readonly lineAdapter: LineOAuthAdapter,
  ) {}

  /**
   * Process LIFF handshake: verify the LINE ID token, converge/provision the
   * User through the shared web-auth engine, then create a real session
   * (access + refresh token). Runs in < 800ms target.
   */
  async processLiffHandshake(
    payload: LiffAuthHandshake,
    ctx: AuthRequestContext,
  ): Promise<LiffSessionResponse> {
    const { idToken, tenantId: tenantIdentifier } = payload;

    // 1. Verify ID Token with LINE (client_id = LINE_LIFF_CHANNEL_ID, i.e.
    //    the MINI App channel that minted the LIFF token).
    let lineProfile: LineProfile;
    try {
      lineProfile = await this.lineAdapter.verifyIdToken(idToken);
    } catch (err) {
      if (err instanceof UnauthorizedException) throw err;
      this.logger.error(`LINE API Error: ${err instanceof Error ? err.message : 'Unknown error'}`);
      throw new UnauthorizedException('Failed to verify LINE ID Token');
    }
    if (!lineProfile?.sub) throw new UnauthorizedException('Invalid or expired LINE ID Token');

    // 2. Resolve the tenant identifier (slug/UUID) to the Tenant row id.
    const tenantId = await this.webAuth.resolveTenantId(tenantIdentifier);

    // 3. Provision / link the User via the shared identity engine (same as
    //    LINE web OAuth). LINE Login does not assert email ownership here, so
    //    emailVerified stays false (never auto-link by unverified email).
    const identity = {
      provider: 'LINE_LIFF' as const,
      providerAccountId: lineProfile.sub,
      email: lineProfile.email ?? null,
      emailVerified: false,
      displayName: lineProfile.name ?? 'LINE User',
      avatarUrl: lineProfile.picture ?? null,
    };
    const provisioned = await this.auth.provisionWebIdentity(identity, tenantId, ctx, 'CLIENT');

    // 4. Sync the LINE profile snapshot (best-effort; User is the SSOT).
    try {
      const delegate = (this.prisma as unknown as {
        lineAuthProfile?: {
          upsert: (args: unknown) => Promise<unknown>;
        };
      }).lineAuthProfile;
      await delegate?.upsert({
        where: { userId: provisioned.user.id },
        update: {
          displayName: lineProfile.name ?? provisioned.user.displayName,
          pictureUrl: lineProfile.picture ?? provisioned.user.avatarUrl,
          email: lineProfile.email ?? provisioned.user.email,
          lastLoginAt: new Date(),
          rawPayload: { ...lineProfile },
        },
        create: {
          userId: provisioned.user.id,
          lineSub: lineProfile.sub,
          displayName: lineProfile.name ?? provisioned.user.displayName,
          pictureUrl: lineProfile.picture ?? provisioned.user.avatarUrl,
          email: lineProfile.email ?? provisioned.user.email,
          rawPayload: { ...lineProfile },
        },
      });
    } catch {
      // profile snapshot is not required for authentication
    }

    // 5. Create the real session (access + refresh tokens, DB Session row).
    const session = await this.auth.createSessionForUser(provisioned.user, tenantId, ctx);
    const lineUserId = provisioned.user.lineUserId ?? lineProfile.sub;

    return {
      success: true,
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
      sessionId: session.sessionId,
      expiresIn: session.expiresIn,
      // Role-separated post-login landing: MEMBER -> /storefront,
      // SELLER/INSTRUCTOR -> /merchant, ADMIN roles -> /admin.
      next: resolveRoleLanding(provisioned.user.role),
      user: {
        id: provisioned.user.id,
        lineUserId,
        displayName: provisioned.user.displayName,
        avatarUrl: provisioned.user.avatarUrl,
        role: provisioned.user.role,
        tenantId: provisioned.user.tenantId ?? tenantId,
      },
    };
  }
}
