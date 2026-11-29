// SSOT Phase 102 Task 1 — TranscodeJob ledger port + Prisma adapter
// Canonical: apps/backend/src/modules/stream/application/vod-job.repository.ts
// - Single-file seam (097 pattern): idempotent upsert per session, progress
//   flips, terminal states. Zero new deps.
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infra/database/prisma.service';
import type { VodJobLedger } from './live-to-vod.service';

type Db = Record<string, Record<string, (...a: unknown[]) => Promise<unknown>>>;

function toLedger(db: Db): VodJobLedger {
  const jobs = db['transcodeJob'];
  return {
    async upsertJob(data) {
      // One round-trip, unique(liveSessionId) enforced by the DB: concurrent
      // STREAM_END/RECORDING_COMPLETE redeliveries cannot create twin jobs.
      const row = (await jobs.upsert({
        where: { liveSessionId: data.liveSessionId },
        update: { lessonId: data.lessonId },
        create: { liveSessionId: data.liveSessionId, lessonId: data.lessonId, progressPct: 0 },
      })) as unknown as { id: string; progressPct: number };
      return row;
    },
    async setProgress(liveSessionId, progressPct) {
      await jobs.update({ where: { liveSessionId }, data: { progressPct } }).catch(() => null);
    },
    async completeJob(liveSessionId, data) {
      // Surface write failures: the queue must see the rejection and retry/DLQ.
      await jobs.update({
        where: { liveSessionId },
        data: { progressPct: 100, hlsManifestPath: data.hlsManifestPath, durationSec: data.durationSec, completedAt: new Date(), errorMessage: null },
      });
    },
    async failJob(liveSessionId, errorMessage) {
      await jobs.update({ where: { liveSessionId }, data: { errorMessage } });
    },
    async findJobBySession(liveSessionId) {
      const row = (await jobs.findUnique({ where: { liveSessionId } }).catch(() => null)) as unknown as {
        id: string; lessonId: string; progressPct: number; hlsManifestPath: string | null; errorMessage: string | null;
      } | null;
      return row;
    },
  };
}

@Injectable()
export class PrismaVodJobRepository implements VodJobLedger {
  constructor(private readonly prisma: PrismaService) {}

  private get root(): VodJobLedger {
    return toLedger(this.prisma as unknown as Db);
  }

  upsertJob(data: { liveSessionId: string; lessonId: string }) { return this.root.upsertJob(data); }
  setProgress(liveSessionId: string, progressPct: number) { return this.root.setProgress(liveSessionId, progressPct); }
  completeJob(liveSessionId: string, data: { hlsManifestPath: string; durationSec: number }) {
    return this.root.completeJob(liveSessionId, data);
  }
  failJob(liveSessionId: string, errorMessage: string) { return this.root.failJob(liveSessionId, errorMessage); }
  findJobBySession(liveSessionId: string) { return this.root.findJobBySession(liveSessionId); }
}
