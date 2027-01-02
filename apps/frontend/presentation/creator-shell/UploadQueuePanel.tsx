'use client';

// SSOT Phase 169 §2.1 — Creator resumable chunk upload panel
// Canonical: apps/frontend/presentation/creator-shell/UploadQueuePanel.tsx
// - Wires ChunkUploadOrchestrator + IndexedDB tenant-isolated manifests with
//   Background Sync registration, pause/resume and two-stage progress
//   (PART_UPLOAD vs TRANSCODE_HLS_QUEUE).
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { ChunkUploadOrchestrator } from '../../application/studio-upload/chunk-upload-orchestrator';
import type { UploadProgress } from '../../domain/creator/creator.types';
import { createIndexedDbChunkStore, registerChunkUploadBackgroundSync } from '../../infrastructure/chunk-storage/indexed-db-chunk-store';
import styles from './creator-shell.module.css';

export interface UploadQueuePanelProps {
  tenant: string;
  courseId?: string;
  lessonId?: string;
}

function newUploadId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {
    // fallback below
  }
  return `up-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

async function presignParts(input: {
  uploadId: string;
  tenantId: string;
  partNumbers: number[];
  fileName?: string;
  fileSize?: number;
}): Promise<Array<{ partNumber: number; url: string }>> {
  const res = await fetch(
    `/api/v1/merchant/studio/upload/parts/presign?tenant=${encodeURIComponent(input.tenantId)}`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        uploadId: input.uploadId,
        tenantId: input.tenantId,
        partNumbers: input.partNumbers,
        fileName: input.fileName,
        fileSize: input.fileSize,
      }),
    },
  );
  if (!res.ok) throw new Error(`presign parts failed (${res.status})`);
  const json = (await res.json()) as { parts?: Array<{ partNumber: number; url: string }> };
  return json.parts ?? [];
}

export function UploadQueuePanel({ tenant, courseId, lessonId }: UploadQueuePanelProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const orchestratorRef = useRef<ChunkUploadOrchestrator | null>(null);
  const [progress, setProgress] = useState<UploadProgress | null>(null);
  const [state, setState] = useState<'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR'>('IDLE');
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [paused, setPaused] = useState(false);

  const deps = useMemo(
    () => ({
      store: createIndexedDbChunkStore(),
    }),
    [],
  );

  const handleFile = useCallback(
    async (file: File | undefined) => {
      if (!file || state === 'LOADING') return;
      setState('LOADING');
      setError(null);
      setMessage(null);
      const uploadId = newUploadId();
      const orchestrator = new ChunkUploadOrchestrator(tenant, {
        store: deps.store,
        onProgress: (p) => setProgress(p),
        isOnline: () => (typeof navigator === 'undefined' ? true : navigator.onLine),
        presign: async () => {
          const res = await fetch(
            `/api/v1/merchant/studio/video/presigned-upload?tenant=${encodeURIComponent(tenant)}`,
            {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({
                fileName: file.name,
                fileSize: file.size,
                contentType: file.type || 'video/mp4',
                uploadId,
                courseId,
                lessonId,
                resumable: true,
              }),
            },
          );
          if (!res.ok) throw new Error(`presign failed (${res.status})`);
          const json = (await res.json()) as { uploadId?: string; objectKey?: string };
          return { uploadId: json.uploadId ?? uploadId, objectKey: json.objectKey };
        },
        presignParts: (input) => presignParts(input),
        uploader: async (_part, url, blob) => {
          const res = await fetch(url, { method: 'PUT', body: blob });
          if (!res.ok) throw new Error(`part upload failed (${res.status})`);
          return { etag: res.headers.get('etag') ?? `etag-${Date.now()}` };
        },
        complete: async (manifest) => {
          const res = await fetch(
            `/api/v1/merchant/studio/video/complete?tenant=${encodeURIComponent(tenant)}`,
            {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({
                uploadId: manifest.uploadId,
                objectKey: manifest.objectKey,
                courseId,
                lessonId,
              }),
            },
          );
          if (!res.ok) throw new Error(`complete failed (${res.status})`);
          return { queued: true };
        },
      });
      orchestratorRef.current = orchestrator;
      try {
        const manifest = await orchestrator.begin({
          fileName: file.name,
          fileSize: file.size,
          contentType: file.type || 'video/mp4',
        });
        const result = await orchestrator.upload(file, manifest);
        if (result.parts.some((p) => p.status !== 'COMMITTED')) {
          setMessage('หยุดชั่วคราวเมื่อออฟไลน์ — Manifest ถูกบันทึกไว้ใน IndexedDB ต่อจาก part ที่ยังไม่ COMMITTED');
          setState('IDLE');
          void registerChunkUploadBackgroundSync();
          return;
        }
        setMessage(
          `อัปโหลดครบ ${result.totalParts} parts — ส่งเข้า Transcode/HLS Queue แล้ว (สถานะไฟล์พร้อมเรียนจะแจ้งเตือนอีกครั้ง)`,
        );
        setState('SUCCESS');
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'อัปโหลดไม่สำเร็จ');
        setState('ERROR');
      }
    },
    [tenant, state, deps.store, courseId, lessonId],
  );

  function togglePause() {
    const orchestrator = orchestratorRef.current;
    if (!orchestrator) return;
    if (paused) {
      orchestrator.resume();
      setPaused(false);
    } else {
      orchestrator.pause();
      setPaused(true);
    }
  }

  return (
    <section className={styles.uploadPanel} aria-label="Resumable Chunk Upload" data-chunk-upload-panel="true">
      <header className={styles.uploadHeader}>
        <div>
          <strong>อัปโหลดแบบ Resumable (Chunk + Background Sync)</strong>
          <p className={styles.uploadHint}>
            Tenant: {tenant} · Manifest แยกตาม Tenant ใน IndexedDB · Resume จาก part ที่ยังไม่ COMMITTED
          </p>
        </div>
        <span className={styles.uploadHint} data-upload-state={state}>
          {state === 'LOADING' ? 'กำลังอัปโหลด…' : state === 'SUCCESS' ? 'อัปโหลดครบ' : state === 'ERROR' ? 'ผิดพลาด' : 'พร้อม'}
        </span>
      </header>

      <div className={styles.uploadStages}>
        <div className={`${styles.uploadStage} ${progress?.stage === 'PART_UPLOAD' ? styles.uploadStageActive : ''}`}>
          <strong>1. Part Upload</strong> (Client → Object Storage)
          <div className={styles.uploadProgressTrack} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress?.percent ?? 0}>
            <div className={styles.uploadProgressBar} style={{ width: `${progress?.percent ?? 0}%` }} />
          </div>
          <p className={styles.uploadHint}>
            {progress ? `${progress.uploadedParts}/${progress.totalParts} parts · ${progress.percent}%` : 'ยังไม่เริ่ม'}
            {progress?.paused ? ' · PAUSED (ออฟไลน์)' : ''}
          </p>
        </div>
        <div className={`${styles.uploadStage} ${progress?.stage === 'TRANSCODE_HLS_QUEUE' ? styles.uploadStageActive : ''}`}>
          <strong>2. Transcode / HLS Queue</strong> (Server Worker)
          <p className={styles.uploadHint}>ไฟล์จะพร้อมเรียนหลัง Worker แปลงเสร็จและส่ง Push แจ้งเตือน</p>
        </div>
      </div>

      <div className={styles.thermalControls}>
        <input
          ref={inputRef}
          type="file"
          accept="video/mp4,video/*,application/pdf,application/epub+zip"
          disabled={state === 'LOADING'}
          onChange={(e) => void handleFile(e.target.files?.[0])}
          aria-label="เลือกไฟล์เพื่ออัปโหลดแบบ chunk"
        />
        <button
          type="button"
          className={`${styles.uploadButton} ${styles.uploadButtonSecondary}`}
          onClick={togglePause}
          disabled={state !== 'LOADING'}
        >
          {paused ? 'Resume' : 'Pause'}
        </button>
      </div>

      {message ? (
        <p role="status" className={styles.uploadHint}>
          {message}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className={styles.uploadError}>
          {error}
        </p>
      ) : null}
    </section>
  );
}

export default UploadQueuePanel;
