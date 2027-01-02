// SSOT Phase 169 §2.1 — Resumable chunk upload orchestrator
// Canonical: apps/frontend/application/studio-upload/chunk-upload-orchestrator.ts
// - Splits a file into chunks, persists the manifest in IndexedDB keyed by
//   tenantId:uploadId, pauses when offline, retries with exponential backoff +
//   jitter, and resumes from the first non-COMMITTED part without re-uploading.
// - Reports two distinct stages: PART_UPLOAD (client → object storage) and
//   TRANSCODE_HLS_QUEUE (server worker) so creators never assume instant HLS.
import {
  CREATOR_DEFAULT_CHUNK_SIZE,
  CREATOR_DEFAULT_MAX_RETRIES,
  assertTenantIsolation,
  type ChunkPartManifest,
  type ChunkUploadManifest,
  type UploadProgress,
} from '../../domain/creator/creator.types';

export interface ChunkStorePort {
  saveManifest(manifest: ChunkUploadManifest): Promise<void>;
  loadManifest(tenantId: string, uploadId: string): Promise<ChunkUploadManifest | null>;
  deleteManifest(tenantId: string, uploadId: string): Promise<void>;
}

export interface PresignPartRequests {
  uploadId: string;
  tenantId: string;
  partNumbers: number[];
  objectKey?: string;
}

export interface PresignedPartUrl {
  partNumber: number;
  url: string;
  headers?: Record<string, string>;
}

/** Uploads a single part; resolves with the ETag returned by object storage. */
export type PartUploader = (
  part: ChunkPartManifest,
  url: string,
  blob: Blob,
) => Promise<{ etag: string }>;

export type PresignFn = (input: {
  tenantId: string;
  fileName: string;
  fileSize: number;
  contentType: string;
  uploadId?: string;
}) => Promise<{ uploadId: string; objectKey?: string }>;

export type PresignPartsFn = (input: PresignPartRequests) => Promise<PresignedPartUrl[]>;

export interface ChunkUploadDeps {
  store: ChunkStorePort;
  uploader: PartUploader;
  presign: PresignFn;
  presignParts: PresignPartsFn;
  /** Optional completion hook (server enqueues transcode/HLS). */
  complete?: (manifest: ChunkUploadManifest) => Promise<{ queued?: boolean }>;
  isOnline?: () => boolean;
  onProgress?: (progress: UploadProgress) => void;
  sleep?: (ms: number) => Promise<void>;
  random?: () => number;
  maxRetries?: number;
  chunkSize?: number;
  /** Client → object storage should not exceed this window. */
  maxRetryDelayMs?: number;
}

export function chunkPartCount(fileSize: number, chunkSize: number): number {
  if (fileSize <= 0) return 0;
  return Math.ceil(fileSize / chunkSize);
}

export function createChunkManifest(input: {
  uploadId: string;
  tenantId: string;
  fileName: string;
  fileSize: number;
  contentType: string;
  chunkSize?: number;
  objectKey?: string;
}): ChunkUploadManifest {
  const chunkSize = input.chunkSize ?? CREATOR_DEFAULT_CHUNK_SIZE;
  const totalParts = chunkPartCount(input.fileSize, chunkSize);
  const parts: ChunkPartManifest[] = [];
  for (let i = 0; i < totalParts; i += 1) {
    parts.push({
      partIndex: i,
      startByte: i * chunkSize,
      endByte: Math.min(input.fileSize, (i + 1) * chunkSize) - 1,
      status: 'PENDING',
      retryCount: 0,
    });
  }
  const now = Date.now();
  return {
    key: `${input.tenantId}:${input.uploadId}`,
    uploadId: input.uploadId,
    tenantId: input.tenantId,
    fileName: input.fileName,
    fileSize: input.fileSize,
    contentType: input.contentType,
    chunkSize,
    totalParts,
    objectKey: input.objectKey,
    transcodeStatus: 'NOT_QUEUED',
    createdAt: now,
    updatedAt: now,
    parts,
  };
}

/** Exponential backoff with jitter: base 500ms, capped at maxRetryDelayMs. */
export function computeBackoffMs(
  retryCount: number,
  random: () => number = Math.random,
  maxRetryDelayMs = 15_000,
): number {
  const base = Math.min(maxRetryDelayMs, 500 * 2 ** Math.max(0, retryCount));
  const jitter = base * 0.25 * Math.max(0, Math.min(1, random()));
  return Math.round(base + jitter);
}

export function firstIncompletePart(manifest: ChunkUploadManifest): ChunkPartManifest | null {
  return manifest.parts.find((p) => p.status !== 'COMMITTED') ?? null;
}

export class ChunkUploadOrchestrator {
  private readonly deps: ChunkUploadDeps;
  private readonly tenantId: string;
  private paused = false;
  private aborted = false;

  constructor(tenantId: string, deps: ChunkUploadDeps) {
    assertTenantIsolation(tenantId, tenantId);
    this.tenantId = tenantId;
    this.deps = deps;
  }

  private online(): boolean {
    return this.deps.isOnline ? this.deps.isOnline() : true;
  }

  private emit(manifest: ChunkUploadManifest, extra: Partial<UploadProgress> = {}): void {
    const committed = manifest.parts.filter((p) => p.status === 'COMMITTED').length;
    const total = manifest.totalParts || 1;
    this.deps.onProgress?.({
      stage: manifest.transcodeStatus === 'NOT_QUEUED' ? 'PART_UPLOAD' : 'TRANSCODE_HLS_QUEUE',
      uploadedParts: committed,
      totalParts: manifest.totalParts,
      percent: Math.round((committed / total) * 100),
      paused: this.paused,
      retryScheduled: false,
      ...extra,
    });
  }

  pause(): void {
    this.paused = true;
  }

  resume(): void {
    this.paused = false;
  }

  abort(): void {
    this.aborted = true;
  }

  /** Load or create a tenant-scoped manifest. */
  async begin(input: {
    fileName: string;
    fileSize: number;
    contentType: string;
    existingUploadId?: string;
  }): Promise<ChunkUploadManifest> {
    if (input.existingUploadId) {
      const existing = await this.deps.store.loadManifest(this.tenantId, input.existingUploadId);
      if (existing) {
        assertTenantIsolation(existing.tenantId, this.tenantId);
        return existing;
      }
    }
    const presigned = await this.deps.presign({
      tenantId: this.tenantId,
      fileName: input.fileName,
      fileSize: input.fileSize,
      contentType: input.contentType,
    });
    const manifest = createChunkManifest({
      uploadId: presigned.uploadId,
      tenantId: this.tenantId,
      fileName: input.fileName,
      fileSize: input.fileSize,
      contentType: input.contentType,
      chunkSize: this.deps.chunkSize,
      objectKey: presigned.objectKey,
    });
    await this.deps.store.saveManifest(manifest);
    this.emit(manifest);
    return manifest;
  }

  /**
   * Uploads every non-COMMITTED part. Offline → pauses and returns the saved
   * manifest; callers resume with the same manifest once connectivity returns.
   */
  async upload(file: Blob, manifest: ChunkUploadManifest): Promise<ChunkUploadManifest> {
    assertTenantIsolation(manifest.tenantId, this.tenantId);
    const maxRetries = this.deps.maxRetries ?? CREATOR_DEFAULT_MAX_RETRIES;
    const sleep = this.deps.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
    const random = this.deps.random ?? Math.random;

    const pending = manifest.parts.filter((p) => p.status !== 'COMMITTED');
    if (pending.length > 0) {
      const presigned = await this.deps.presignParts({
        uploadId: manifest.uploadId,
        tenantId: manifest.tenantId,
        objectKey: manifest.objectKey,
        partNumbers: pending.map((p) => p.partIndex),
      });
      const urlByPart = new Map<number, string>();
      for (const entry of presigned) urlByPart.set(entry.partNumber, entry.url);

      for (const part of manifest.parts) {
        if (part.status === 'COMMITTED') continue;
        if (this.aborted) break;
        if (this.paused || !this.online()) {
          this.paused = true;
          manifest.updatedAt = Date.now();
          await this.deps.store.saveManifest(manifest);
          this.emit(manifest, { paused: true });
          return manifest;
        }
        const url = urlByPart.get(part.partIndex);
        if (!url) throw new Error(`Missing presigned URL for part ${part.partIndex}`);
        const blob = file.slice(part.startByte, part.endByte + 1);
        let attempt = part.retryCount;
        for (;;) {
          part.status = 'UPLOADING';
          this.emit(manifest);
          try {
            const { etag } = await this.deps.uploader(part, url, blob);
            part.etag = etag;
            part.status = 'COMMITTED';
            manifest.updatedAt = Date.now();
            await this.deps.store.saveManifest(manifest);
            this.emit(manifest);
            break;
          } catch (err) {
            attempt += 1;
            part.retryCount = attempt;
            part.status = 'FAILED';
            manifest.updatedAt = Date.now();
            await this.deps.store.saveManifest(manifest);
            if (!this.online() || this.paused) {
              this.paused = true;
              this.emit(manifest, { paused: true });
              return manifest;
            }
            if (attempt > maxRetries) {
              this.emit(manifest);
              throw err;
            }
            const delay = computeBackoffMs(attempt - 1, random, this.deps.maxRetryDelayMs);
            this.emit(manifest, { retryScheduled: true });
            await sleep(delay);
          }
        }
      }
    }

    if (this.aborted) {
      await this.deps.store.saveManifest(manifest);
      return manifest;
    }

    // All parts committed → hand off to server transcode queue.
    const completed = await this.deps.complete?.(manifest);
    manifest.transcodeStatus = completed?.queued === false ? 'NOT_QUEUED' : 'QUEUED';
    manifest.updatedAt = Date.now();
    await this.deps.store.saveManifest(manifest);
    this.emit(manifest);
    return manifest;
  }

  async discard(uploadId: string): Promise<void> {
    await this.deps.store.deleteManifest(this.tenantId, uploadId);
  }
}

export function createChunkUploadOrchestrator(
  tenantId: string,
  deps: ChunkUploadDeps,
): ChunkUploadOrchestrator {
  return new ChunkUploadOrchestrator(tenantId, deps);
}
