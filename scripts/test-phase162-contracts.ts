// SSOT Phase 162 §10.1 — live classroom contracts.
// Run: npx tsx scripts/test-phase162-contracts.ts
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import {
  LIVE_LATENCY_CEILING_MS,
  LIVE_PLAYBACK_TOKEN_TTL_SEC,
  LiveStreamAccessPayloadSchema,
  liveChatWindow,
} from '../packages/shared/src/index';

let passed = 0;
function ok(label: string): void {
  passed++;
  console.log(`  ✓ ${label}`);
}

function main(): void {
  // 1. Shared live budgets are the single source.
  {
    assert.equal(LIVE_LATENCY_CEILING_MS, 1500, 'latency ceiling 1.5s');
    assert.equal(LIVE_PLAYBACK_TOKEN_TTL_SEC, 300, 'short-lived playback token');
    assert.deepEqual(liveChatWindow([1, 2, 3, 4], 2), [3, 4], 'chat window keeps newest');
    ok('budgets: 1.5s latency, 5min token, capped chat window');
  }

  // 2. Access payload is signed and watermarked.
  {
    const payload = LiveStreamAccessPayloadSchema.parse({
      sessionId: '11111111-1111-4111-8111-111111111111',
      vendor: 'AMAZON_IVS',
      playbackUrl: 'https://video.example.com/master.m3u8',
      playbackToken: 'signed-token',
      watermarkData: { text: 'U1 | 2026', userIdHash: 'hash1234', timestamp: '2026-12-23T00:00:00.000Z' },
      expiresAt: '2026-12-23T00:05:00.000Z',
    });
    assert.equal(payload.vendor, 'AMAZON_IVS');
    assert.equal(
      LiveStreamAccessPayloadSchema.safeParse({ ...payload, playbackUrl: 'not-a-url' }).success,
      false,
      'playback URL must be a URL',
    );
    assert.equal(
      LiveStreamAccessPayloadSchema.safeParse({ ...payload, watermarkData: undefined }).success,
      false,
      'watermark is mandatory',
    );
    ok('access payload: URL + watermark required, vendor typed');
  }

  // 3. Player has a real reconnect state machine, no stream key on the client.
  {
    const player = readFileSync('apps/frontend/components/live/WebRtcIvsPlayer.tsx', 'utf8');
    for (const state of ['CONNECTING', 'PLAYING', 'RECONNECTING', 'ERROR']) {
      assert.ok(player.includes(state), `missing state ${state}`);
    }
    assert.ok(player.includes('MAX_RECONNECT_ATTEMPTS'), 'bounded retries');
    assert.ok(player.includes('2 ** retryRef.current'), 'exponential backoff');
    assert.ok(player.includes('retryNow'), 'manual retry');
    assert.ok(!player.includes('streamKey'), 'no stream key in the client');

    assert.ok(existsSync('apps/frontend/lib/stream/live-gatekeeper-client.ts'), 'gatekeeper client exists');
    assert.ok(existsSync('apps/backend/src/modules/stream/live-gatekeeper.service.ts'), 'gatekeeper server exists');
    ok('player: 4-state machine, backoff, manual retry, no stream key');
  }

  // 4. Instructor runbook exists and protects the stream key.
  {
    const runbook = readFileSync('docs/live-obs-runbook.md', 'utf8');
    assert.ok(runbook.includes('OBS'));
    assert.ok(runbook.includes('Stream key'));
    assert.ok(runbook.includes('Rotate Key'), 'rotation procedure documented');
    assert.ok(runbook.includes('อย่าแชร์ key'), 'key hygiene documented');
    ok('OBS/RTMP runbook: setup, rotation, incident checklist');
  }

  // 5. Docs.
  {
    assert.ok(existsSync('docs/adr/ADR-162-live-classroom.md'), 'ADR-162 exists');
    assert.ok(existsSync('Phases/phase_162:liveclassroom.md'), 'phase document exists');
    ok('docs: ADR + phase document');
  }

  console.log(`\nPhase162 contracts: ${passed} groups passed`);
}

main();
