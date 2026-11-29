// SSOT Phase 096 BDD-1 — Join/leave squad usecases (capacity-guarded)
// Canonical: apps/backend/src/modules/squad/application/join-squad.usecase.ts
// - Code-gated join (private-by-code, public-by-id) + capacity guard +
//   atomic member row. Leave removes the row (leader-last-member disbands
//   upstream). Port-based tests. Zero new deps.
import { BadRequestException, ConflictException, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { SQUAD_STREAM } from '@repo/shared';
import { assertJoinable } from '../domain/squad.entity';
import type { SquadRepository } from '../domain/squad.repository.interface';

export interface SquadBus {
  xadd(stream: string, fields: Record<string, string | number>): Promise<unknown>;
}

/** Optional repository capability: conditionally create a member only while room remains. */
export type CapacityGuardedSquadRepository = SquadRepository & {
  addMemberIfCapacity?(args: {
    squadId: string;
    userId: string;
    role: string;
    maxMembers: number;
  }): Promise<boolean>;
};

// Serializes joins per squad in-process; capacity is rechecked inside this
// gate so concurrent requests cannot both observe the same free slot.
const joinLocks = new Map<string, Promise<void>>();

async function withJoinLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const previous = joinLocks.get(key) ?? Promise.resolve();
  let release: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const tail = previous.then(() => gate);
  joinLocks.set(key, tail);
  await previous;
  try {
    return await fn();
  } finally {
    release();
    if (joinLocks.get(key) === tail) joinLocks.delete(key);
  }
}

@Injectable()
export class JoinSquadUsecase {
  constructor(
    private readonly repo: SquadRepository,
    @Optional() private readonly bus?: SquadBus,
  ) {}

  async execute(args: { userId: string; squadCode?: string; squadId?: string }): Promise<{ squadId: string; memberCount: number }> {
    if (!args.squadCode && !args.squadId) throw new BadRequestException('Missing squadCode/squadId');
    const room = args.squadCode
      ? await this.repo.findByCode(args.squadCode)
      : await this.repo.findById(args.squadId as string);
    if (!room) throw new NotFoundException('Squad not found');
    assertJoinable({
      memberCount: room.members.length,
      maxMembers: room.maxMembers,
      memberIds: room.members.map((m) => m.userId),
      userId: args.userId,
    });
    const repo = this.repo as CapacityGuardedSquadRepository;
    const memberCount = await withJoinLock(room.id, async () => {
      // Recheck inside the gate; the lookup above may be a stale snapshot.
      const fresh = await repo.findById(room.id);
      if (!fresh) throw new NotFoundException('Squad not found');
      assertJoinable({
        memberCount: fresh.members.length,
        maxMembers: fresh.maxMembers,
        memberIds: fresh.members.map((m) => m.userId),
        userId: args.userId,
      });
      if (repo.addMemberIfCapacity) {
        const added = await repo.addMemberIfCapacity({
          squadId: fresh.id,
          userId: args.userId,
          role: 'MEMBER',
          maxMembers: fresh.maxMembers,
        });
        if (!added) throw new ConflictException('Squad is full');
      } else {
        await repo.addMember(fresh.id, args.userId, 'MEMBER');
      }
      return fresh.members.length + 1;
    });
    await this.bus
      ?.xadd(SQUAD_STREAM, { event: 'squad_joined', squadId: room.id, userId: args.userId, at: Date.now() })
      .catch(() => undefined);
    return { squadId: room.id, memberCount };
  }
}

@Injectable()
export class LeaveSquadUsecase {
  constructor(private readonly repo: SquadRepository) {}

  async execute(args: { userId: string; squadId: string }): Promise<boolean> {
    const room = await this.repo.findById(args.squadId);
    if (!room) throw new NotFoundException('Squad not found');
    await this.repo.removeMember(args.squadId, args.userId);
    return true;
  }
}
