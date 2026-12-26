// SSOT Phase 006 §5.2 — LINE ID Token verifier (verify-endpoint primary, kid/certs check, Zod-validated)
// Zero-dep: global fetch + manual base64url decode (no jsonwebtoken / jwks-rsa / node-fetch).
// Fail-fast 401 INVALID_LINE_TOKEN on malformed signature, audience mismatch, expiry, or stale iat.
//
// LINE issues two kinds of ID tokens:
//   - web login (authorization code flow): `alg=HS256`, signed with the channel
//     secret and carrying NO `kid` in the JWT header.
//   - LINE SDK / LIFF: `alg=ES256`, signed with a rotating key and carrying `kid`.
// The LINE verify endpoint validates both signatures; the JWKS/kid check below
// is only an optional fast-fail for ES256 tokens that actually carry a kid.
import { Injectable, Logger, Optional, UnauthorizedException } from '@nestjs/common';
import { DecodedLineTokenSchema, type DecodedLineToken } from '@repo/shared';
import { RedisClusterService } from '../../../infra/redis/redis-cluster.service';

const VERIFY_URL = 'https://api.line.me/oauth2/v2.1/verify';
const CERTS_URL = 'https://api.line.me/oauth2/v2.1/certs';
const CERTS_CACHE_KEY = 'line:jwks:kids';
const CERTS_CACHE_TTL_SEC = 24 * 60 * 60; // 24h edge cache (§8.1)
const MAX_TOKEN_AGE_SEC = 300; // replay guard: reject tokens minted >5min ago (§8.1)

function b64urlDecodeJson(segment: string): unknown {
  const pad = segment.length % 4 === 0 ? '' : '='.repeat(4 - (segment.length % 4));
  const b64 = segment.replace(/-/g, '+').replace(/_/g, '/') + pad;
  return JSON.parse(Buffer.from(b64, 'base64').toString('utf8')) as unknown;
}

function nonEmptyString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim().length > 0 ? value : undefined;
}

function optionalUrl(value: unknown): string | undefined {
  const raw = nonEmptyString(value);
  if (!raw) return undefined;
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' || url.protocol === 'http:' ? raw : undefined;
  } catch {
    return undefined;
  }
}

function optionalEmail(value: unknown): string | undefined {
  const raw = nonEmptyString(value);
  return raw && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw) ? raw : undefined;
}

interface JwtHeader {
  kid?: string;
  alg?: string;
}

@Injectable()
export class LineVerifierService {
  private readonly logger = new Logger(LineVerifierService.name);

  constructor(
    private readonly redis: RedisClusterService,
    @Optional() private readonly channelId: string = process.env.LINE_LOGIN_CHANNEL_ID ?? '',
  ) {}

  async verifyIdToken(idToken: string, expectedChannelId?: string): Promise<DecodedLineToken> {
    if (!idToken || idToken.split('.').length !== 3) {
      throw this.reject('malformed_token');
    }
    // 1. Header sanity. Web-login tokens are HS256 without a kid; ES256 tokens
    //    (LIFF / SDK) must carry a kid.
    let header: JwtHeader;
    try {
      header = b64urlDecodeJson(idToken.split('.')[0]) as JwtHeader;
    } catch {
      throw this.reject('invalid_header');
    }
    if (!header.alg || header.alg === 'none') {
      throw this.reject('unsupported_alg');
    }
    if (header.kid) {
      // 2. kid must exist in LINE certs (24h Redis edge cache). Refresh once on
      //    a miss so key rotation does not reject valid tokens for a day.
      //    Definitive mismatch rejects; fetch/cache failures fail open to the
      //    verify endpoint (authoritative).
      const kids = await this.getKnownKids().catch(() => null);
      if (kids && kids.length > 0 && !kids.includes(header.kid)) {
        const refreshed = await this.getKnownKids(true).catch(() => null);
        if (refreshed && refreshed.length > 0 && !refreshed.includes(header.kid)) {
          throw this.reject('unknown_kid');
        }
      }
    } else if (header.alg !== 'HS256') {
      // ES256 / RS256 and friends must include a kid; only LINE web login
      // (HS256, channel-secret signed) legitimately omits it.
      throw this.reject('missing_kid');
    }

    // 3. Primary verification via LINE OAuth2 verify engine
    const channelId = expectedChannelId || this.channelId;
    if (!channelId && process.env.NODE_ENV === 'production') {
      // Without a channel id the audience check is skipped entirely — fail
      // closed rather than accepting a token minted for another LINE channel.
      throw this.reject('missing_channel_id');
    }
    let payload: Record<string, unknown>;
    try {
      const res = await fetch(VERIFY_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ id_token: idToken, client_id: channelId }).toString(),
        signal: AbortSignal.timeout(8_000),
      });
      if (!res.ok) {
        const detail = await readSafeErrorDetail(res);
        this.logger.warn(
          `LINE verify endpoint rejected token: status=${res.status}${detail ? ` detail=${detail}` : ''}`,
        );
        throw new UnauthorizedException('INVALID_LINE_TOKEN');
      }
      payload = (await res.json()) as Record<string, unknown>;
    } catch (err) {
      if (err instanceof UnauthorizedException) throw err;
      this.logger.warn(
        `LINE verify endpoint request failed: ${err instanceof Error ? err.message : String(err)}`,
      );
      throw this.reject('verify_unreachable');
    }

    // 4. Zod validation + freshness (exp/aud/iat). Optional profile fields are
    //    normalized so empty/null values from LINE never reject a valid login.
    const parsed = DecodedLineTokenSchema.safeParse({
      iss: payload['iss'],
      sub: payload['sub'],
      aud: payload['aud'],
      exp: Number(payload['exp']),
      iat: Number(payload['iat']),
      nonce: nonEmptyString(payload['nonce']),
      name: nonEmptyString(payload['name']),
      picture: optionalUrl(payload['picture']),
      email: optionalEmail(payload['email']),
    });
    if (!parsed.success) {
      const fields = parsed.error.issues.map((i) => i.path.join('.') || '<root>').join(',');
      throw this.reject('schema', `fields=${fields}`);
    }
    const nowSec = Math.floor(Date.now() / 1000);
    if (parsed.data.exp <= nowSec) throw this.reject('expired');
    if (channelId && parsed.data.aud !== channelId) throw this.reject('audience_mismatch');
    if (nowSec - parsed.data.iat > MAX_TOKEN_AGE_SEC) throw this.reject('stale_iat');
    return parsed.data;
  }

  private reject(reason: string, extra?: string): UnauthorizedException {
    this.logger.warn(
      `LINE ID token rejected: reason=${reason}${extra ? ` ${extra}` : ''}`,
    );
    return new UnauthorizedException('INVALID_LINE_TOKEN');
  }

  private async getKnownKids(forceRefresh = false): Promise<string[] | null> {
    if (!forceRefresh) {
      try {
        const cached = await this.redis.get(CERTS_CACHE_KEY);
        if (cached) return JSON.parse(cached) as string[];
      } catch {
        return null;
      }
    }
    const res = await fetch(CERTS_URL, { signal: AbortSignal.timeout(5_000) });
    if (!res.ok) return null; // fail open: verify endpoint remains authoritative
    const certs = (await res.json()) as { keys?: Array<{ kid?: string }> };
    const kids = (certs.keys ?? []).map((k) => k.kid).filter((k): k is string => !!k);
    if (kids.length > 0) {
      await this.redis.setex(CERTS_CACHE_KEY, CERTS_CACHE_TTL_SEC, JSON.stringify(kids)).catch(() => undefined);
    }
    return kids.length > 0 ? kids : null;
  }
}

async function readSafeErrorDetail(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as Record<string, unknown>;
    const code = typeof body?.['error'] === 'string' ? body['error'] : '';
    const desc = typeof body?.['error_description'] === 'string' ? body['error_description'] : '';
    return [code, desc].filter(Boolean).join(': ').slice(0, 300);
  } catch {
    return '';
  }
}
