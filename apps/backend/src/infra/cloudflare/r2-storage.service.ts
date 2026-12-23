// SSOT Phase 000 (URL builder) + Phase 036 §5.1 (SigV4 S3-compatible transport)
// Canonical: apps/backend/src/infra/cloudflare/r2-storage.service.ts
// (legacy src/backend/infra/cloudflare/r2-storage.service.ts)
// - Phase 000 surface (objectUrl/chunkPath/hlsPath) preserved verbatim.
// - Phase 036 transport: R2 is S3-compatible — signed GET/PUT + presigned URLs
//   via SigV4 implemented on node:crypto + global fetch (zero new deps;
//   RISK_CALL deviation: no @aws-sdk/client-s3 in this monorepo).
// - Missing R2 credentials fail explicit 503 (never a fabricated URL, Gate 4).
// - Zero new deps.
import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { createHash, createHmac } from 'node:crypto';

export interface R2Config {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
}

function sha256Hex(data: string): string {
  return createHash('sha256').update(data, 'utf8').digest('hex');
}

function hmacHex(key: string | Buffer, data: string): Buffer {
  return createHmac('sha256', key).update(data, 'utf8').digest();
}

function amzDates(now: Date = new Date()): { amzDate: string; dateStamp: string } {
  const p = (n: number) => String(n).padStart(2, '0');
  const amzDate =
    `${now.getUTCFullYear()}${p(now.getUTCMonth() + 1)}${p(now.getUTCDate())}` +
    `T${p(now.getUTCHours())}${p(now.getUTCMinutes())}${p(now.getUTCSeconds())}Z`;
  return { amzDate, dateStamp: amzDate.slice(0, 8) };
}

@Injectable()
export class R2StorageService {
  private readonly logger = new Logger(R2StorageService.name);
  private endpoint = process.env.R2_ENDPOINT ?? '';
  private bucket = process.env.R2_BUCKET ?? 'ebook-chunks';

  /** Public edge URL for a stored object (served through CDN/R2, no egress fee). */
  objectUrl(storagePath: string): string {
    return `${this.endpoint}/${this.bucket}/${storagePath}`;
  }

  chunkPath(productId: string, page: number): string {
    return `ebooks/${productId}/page-${page}.svg`;
  }

  hlsPath(courseId: string, rendition: string, segment: string): string {
    return `hls/${courseId}/${rendition}/${segment}`;
  }

  /** Read R2 credentials (throws 503 when unconfigured — explicit, Gate 4). */
  config(): R2Config {
    const accountId = process.env.R2_ACCOUNT_ID ?? '';
    const accessKeyId = process.env.R2_ACCESS_KEY_ID ?? '';
    const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY ?? '';
    const bucket = process.env.R2_VAULT_BUCKET ?? 'omni-commerce-vault';
    if (!accountId || !accessKeyId || !secretAccessKey) {
      throw new ServiceUnavailableException('R2 storage not configured');
    }
    return { accountId, accessKeyId, secretAccessKey, bucket };
  }

  endpointFor(accountId: string): string {
    if (this.endpoint) return this.endpoint;
    return `https://${accountId}.r2.cloudflarestorage.com`;
  }

  /** Presigned URLs must keep the endpoint scheme (https on R2, http on local S3 mocks). */
  private presignHost(cfg: R2Config): { host: string; baseUrl: string } {
    const url = new URL(this.endpointFor(cfg.accountId));
    return { host: url.host, baseUrl: `${url.protocol}//${url.host}` };
  }

  private signingKey(secret: string, dateStamp: string): Buffer {
    const kDate = hmacHex(`AWS4${secret}`, dateStamp);
    const kRegion = hmacHex(kDate, 'auto');
    const kService = hmacHex(kRegion, 's3');
    return hmacHex(kService, 'aws4_request');
  }

  /** SigV4 presigned GET URL (short-lived bearer, BDD Scenario 2: 60s HLS). */
  presignedGetUrl(objectKey: string, expiresInSeconds: number, contentType?: string): string {
    const cfg = this.config();
    const { host, baseUrl } = this.presignHost(cfg);
    const { amzDate, dateStamp } = amzDates();
    const credential = `${cfg.accessKeyId}/${dateStamp}/auto/s3/aws4_request`;
    const params: Array<[string, string]> = [
      ['X-Amz-Algorithm', 'AWS4-HMAC-SHA256'],
      ['X-Amz-Credential', credential],
      ['X-Amz-Date', amzDate],
      ['X-Amz-Expires', String(Math.max(1, Math.min(expiresInSeconds, 604800)))],
      ['X-Amz-SignedHeaders', 'host'],
    ];
    if (contentType) params.push(['response-content-type', contentType]);
    const canonicalQuery = params
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
      .sort()
      .join('&');
    const canonicalRequest = [
      'GET',
      `/${cfg.bucket}/${objectKey.split('/').map((s) => encodeURIComponent(s)).join('/')}`,
      canonicalQuery,
      `host:${host}\n`,
      'host',
      'UNSIGNED-PAYLOAD',
    ].join('\n');
    const scope = `${dateStamp}/auto/s3/aws4_request`;
    const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256Hex(canonicalRequest)].join('\n');
    const signature = hmacHex(this.signingKey(cfg.secretAccessKey, dateStamp), stringToSign).toString('hex');
    return `${baseUrl}/${cfg.bucket}/${objectKey}?${canonicalQuery}&X-Amz-Signature=${signature}`;
  }

  /** SigV4 presigned PUT URL (creator direct upload, §3.2 mutation). */
  presignedPutUrl(objectKey: string, contentType: string, expiresInSeconds: number): string {
    const cfg = this.config();
    const { host, baseUrl } = this.presignHost(cfg);
    const { amzDate, dateStamp } = amzDates();
    const credential = `${cfg.accessKeyId}/${dateStamp}/auto/s3/aws4_request`;
    const params: Array<[string, string]> = [
      ['X-Amz-Algorithm', 'AWS4-HMAC-SHA256'],
      ['X-Amz-Credential', credential],
      ['X-Amz-Date', amzDate],
      ['X-Amz-Expires', String(Math.max(1, Math.min(expiresInSeconds, 604800)))],
      ['X-Amz-SignedHeaders', 'host'],
    ];
    const canonicalQuery = params
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
      .sort()
      .join('&');
    const canonicalRequest = [
      'PUT',
      `/${cfg.bucket}/${objectKey.split('/').map((s) => encodeURIComponent(s)).join('/')}`,
      canonicalQuery,
      `host:${host}\n`,
      'host',
      'UNSIGNED-PAYLOAD',
    ].join('\n');
    const scope = `${dateStamp}/auto/s3/aws4_request`;
    const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256Hex(canonicalRequest)].join('\n');
    const signature = hmacHex(this.signingKey(cfg.secretAccessKey, dateStamp), stringToSign).toString('hex');
    return `${baseUrl}/${cfg.bucket}/${objectKey}?${canonicalQuery}&X-Amz-Signature=${signature}`;
  }

  private authHeader(
    cfg: R2Config,
    method: string,
    objectKey: string,
    payloadHash: string,
    contentType: string,
    amzDate: string,
    dateStamp: string,
  ): string {
    const host = new URL(this.endpointFor(cfg.accountId)).host;
    const canonicalRequest = [
      method,
      `/${cfg.bucket}/${objectKey.split('/').map((s) => encodeURIComponent(s)).join('/')}`,
      '',
      `content-type:${contentType}\nhost:${host}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amzDate}\n`,
      'content-type;host;x-amz-content-sha256;x-amz-date',
      payloadHash,
    ].join('\n');
    const scope = `${dateStamp}/auto/s3/aws4_request`;
    const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256Hex(canonicalRequest)].join('\n');
    const signature = hmacHex(this.signingKey(cfg.secretAccessKey, dateStamp), stringToSign).toString('hex');
    return `AWS4-HMAC-SHA256 Credential=${cfg.accessKeyId}/${scope}, SignedHeaders=content-type;host;x-amz-content-sha256;x-amz-date, Signature=${signature}`;
  }

  /** Signed GET object as text (chunk/manifest fetch, BDD Scenario 1). */
  async getObjectText(objectKey: string): Promise<string> {
    const buf = await this.getObjectBuffer(objectKey);
    return buf.toString('utf-8');
  }

  /** Signed GET object as bytes (Phase 043: raw video parts / key material). */
  async getObjectBuffer(objectKey: string): Promise<Buffer> {
    const cfg = this.config();
    const { amzDate, dateStamp } = amzDates();
    const payloadHash = sha256Hex('');
    const url = `${this.endpointFor(cfg.accountId)}/${cfg.bucket}/${objectKey}`;
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: this.authHeader(cfg, 'GET', objectKey, payloadHash, 'application/octet-stream', amzDate, dateStamp),
        'x-amz-date': amzDate,
        'x-amz-content-sha256': payloadHash,
      },
    });
    if (!res.ok) throw new Error(`R2 GET ${res.status} for ${objectKey}`);
    // Binary-safe primary path; tolerate minimal fetch shims (tests/edge) that
    // only implement text(). Real R2 responses always expose arrayBuffer().
    const body = res as unknown as {
      arrayBuffer?: () => Promise<ArrayBuffer>;
      text?: () => Promise<string>;
    };
    if (typeof body.arrayBuffer === 'function') return Buffer.from(await body.arrayBuffer());
    if (typeof body.text === 'function') return Buffer.from(await body.text(), 'utf-8');
    throw new Error(`R2 GET unreadable body for ${objectKey}`);
  }

  /**
   * Phase 164 readiness probe: signed HEAD on the bucket, bounded and
   * non-throwing. Unconfigured R2 returns true (no signal to probe, matching
   * the payment probe). Any answer below 5xx proves the origin is reachable;
   * network faults/5xx report false. Readiness treats a false as DEGRADED.
   */
  async probe(timeoutMs = 1500): Promise<boolean> {
    let cfg: R2Config;
    try {
      cfg = this.config();
    } catch {
      return true;
    }
    const { amzDate, dateStamp } = amzDates();
    const payloadHash = sha256Hex('');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(`${this.endpointFor(cfg.accountId)}/${cfg.bucket}/`, {
        method: 'HEAD',
        headers: {
          Authorization: this.authHeader(cfg, 'HEAD', '', payloadHash, 'application/octet-stream', amzDate, dateStamp),
          'Content-Type': 'application/octet-stream',
          'x-amz-date': amzDate,
          'x-amz-content-sha256': payloadHash,
        },
        signal: controller.signal,
      });
      return res.status < 500;
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  }

  /** Signed PUT object (chunk/segment upload, BDD Scenario 3). */
  async putObject(objectKey: string, body: string | Buffer, contentType: string): Promise<{ eTag: string }> {
    const payload = typeof body === 'string' ? body : body.toString('utf-8');
    return this.putObjectBuffer(objectKey, Buffer.from(payload, 'utf-8'), contentType);
  }

  /**
   * Phase 123 additive seam — signed PUT Bucket lifecycle (?lifecycle).
   * Reuses this file's SigV4 helpers (no @aws-sdk; RISK_CALL deviation
   * documented in the storage service). Subresource query participates
   * in the canonical request per SigV4 (S3 lifecycle API).
   */
  async putBucketLifecycle(bucket: string, xml: string): Promise<void> {
    const cfg = this.config();
    const host = new URL(this.endpointFor(cfg.accountId)).host;
    const { amzDate, dateStamp } = amzDates();
    const payloadHash = sha256Hex(xml);
    const contentType = 'application/xml';
    const canonicalRequest = [
      'PUT',
      `/${bucket}/`,
      'lifecycle=',
      `content-type:${contentType}\nhost:${host}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amzDate}\n`,
      'content-type;host;x-amz-content-sha256;x-amz-date',
      payloadHash,
    ].join('\n');
    const scope = `${dateStamp}/auto/s3/aws4_request`;
    const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256Hex(canonicalRequest)].join('\n');
    const signature = hmacHex(this.signingKey(cfg.secretAccessKey, dateStamp), stringToSign).toString('hex');
    const res = await fetch(`https://${host}/${bucket}/?lifecycle`, {
      method: 'PUT',
      headers: {
        Authorization: `AWS4-HMAC-SHA256 Credential=${cfg.accessKeyId}/${scope}, SignedHeaders=content-type;host;x-amz-content-sha256;x-amz-date, Signature=${signature}`,
        'Content-Type': contentType,
        'x-amz-date': amzDate,
        'x-amz-content-sha256': payloadHash,
      },
      body: xml,
    });
    if (!res.ok) {
      this.logger.warn(`R2 lifecycle PUT failed: ${res.status} for ${bucket}`);
      throw new Error(`R2 LIFECYCLE ${res.status} for ${bucket}`);
    }
  }

  /** Binary-safe signed PUT (Phase 043: .ts segments / key files). */
  async putObjectBuffer(objectKey: string, body: Buffer, contentType: string): Promise<{ eTag: string }> {
    const cfg = this.config();
    const { amzDate, dateStamp } = amzDates();
    const payloadHash = createHash('sha256').update(body).digest('hex');
    const url = `${this.endpointFor(cfg.accountId)}/${cfg.bucket}/${objectKey}`;
    const res = await fetch(url, {
      method: 'PUT',
      headers: {
        Authorization: this.authHeader(cfg, 'PUT', objectKey, payloadHash, contentType, amzDate, dateStamp),
        'Content-Type': contentType,
        'x-amz-date': amzDate,
        'x-amz-content-sha256': payloadHash,
      },
      body: new Uint8Array(body),
    });
    if (!res.ok) {
      this.logger.warn(`R2 PUT failed: ${res.status} for ${objectKey}`);
      throw new Error(`R2 PUT ${res.status} for ${objectKey}`);
    }
    return { eTag: res.headers.get('etag') ?? '' };
  }
}
