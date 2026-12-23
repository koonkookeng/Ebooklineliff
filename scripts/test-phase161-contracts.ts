// SSOT Phase 161 §10.1 — AI / social / B2B contracts.
// Run: npx tsx scripts/test-phase161-contracts.ts
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { ForbiddenException } from '@nestjs/common';
import { FetchPageNotesUsecase } from '../apps/backend/src/modules/social-reading/application/fetch-page-notes.usecase';
import { CreateNoteUsecase } from '../apps/backend/src/modules/social-reading/application/create-note.usecase';
import { ToggleLikeNoteUsecase } from '../apps/backend/src/modules/social-reading/application/toggle-like-note.usecase';

let passed = 0;
function ok(label: string): void {
  passed++;
  console.log(`  ✓ ${label}`);
}

const EBOOK_ID = '11111111-1111-4111-8111-111111111111';
const cache = {
  get: async () => null,
  set: async () => undefined,
  del: async () => undefined,
};
const bus = { xadd: async () => 1 };
const groups = { memberGroupIds: async () => [] as string[] };
const deny = { hasAccess: async () => false };
const allow = { hasAccess: async () => true };

function repo(): Record<string, unknown> {
  const rows = [
    {
      id: 'note-1',
      userId: 'other-user',
      userDisplayName: 'นักอ่านคนอื่น',
      visibility: 'PUBLIC',
      studyGroupId: null,
      pageNumber: 3,
      positionX: 10,
      positionY: 20,
      content: 'ข้อความแชร์',
      likesCount: 2,
    },
  ];
  return {
    pageNotes: async () => rows,
    memberGroupIds: async () => [],
    createNote: async () => {
      throw new Error('createNote must not be called without entitlement');
    },
    toggleLike: async () => {
      throw new Error('toggleLike must not be called without entitlement');
    },
  };
}

async function main(): Promise<void> {
  // 1. Reading notes requires entitlement (fail closed).
  {
    const denied = new FetchPageNotesUsecase(repo() as never, cache as never, groups as never, deny);
    await assert.rejects(
      () => denied.execute({ readerUserId: 'u1', ebookId: EBOOK_ID, pageNumber: 3 }),
      (error: unknown) => error instanceof ForbiddenException,
    );

    const allowed = new FetchPageNotesUsecase(repo() as never, cache as never, groups as never, allow);
    const notes = await allowed.execute({ readerUserId: 'u1', ebookId: EBOOK_ID, pageNumber: 3 });
    assert.equal(notes.length, 1);
    assert.equal(notes[0].content, 'ข้อความแชร์');
    ok('fetch notes: no entitlement → 403, with entitlement → visible');
  }

  // 2. Writing a note and liking are gated too.
  {
    const create = new CreateNoteUsecase(repo() as never, cache as never, bus as never, deny);
    await assert.rejects(
      () =>
        create.execute({
          userId: 'u1',
          userDisplayName: 'U1',
          input: {
            ebookId: EBOOK_ID,
            pageNumber: 3,
            positionX: 10,
            positionY: 10,
            content: 'โน้ตของฉัน',
            visibility: 'PRIVATE',
            noteType: 'MARGIN_TEXT',
          },
        }),
      (error: unknown) => error instanceof ForbiddenException,
    );

    const like = new ToggleLikeNoteUsecase(repo() as never, cache as never, bus as never, deny);
    await assert.rejects(
      () => like.execute({ userId: 'u1', noteId: 'note-1', ebookId: EBOOK_ID, pageNumber: 3 }),
      (error: unknown) => error instanceof ForbiddenException,
    );
    ok('create note + like: denied without entitlement');
  }

  // 3. The module wires the Prisma-backed port into all three usecases.
  {
    const module = readFileSync(
      'apps/backend/src/modules/social-reading/social-reading.module.ts',
      'utf8',
    );
    assert.equal(module.split('entitlementPort(prisma)').length - 1, 3, 'three usecases gated');
    assert.ok(module.includes("expiresAt: { gt: new Date() }"), 'expired licenses are excluded');
    ok('module wiring: entitlement port on fetch/create/like, expiry aware');
  }

  // 4. Docs.
  {
    assert.ok(existsSync('docs/adr/ADR-161-ai-social-b2b.md'), 'ADR-161 exists');
    assert.ok(existsSync('Phases/phase_161:aisocialb2b.md'), 'phase document exists');
    ok('docs: ADR + phase document');
  }

  console.log(`\nPhase161 contracts: ${passed} groups passed`);
}

void main();
