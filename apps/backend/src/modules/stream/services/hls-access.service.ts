// SSOT Phase 050 §5.1/§8.1 — HLS playback entitlement gate (P0 F-002)
// Canonical: apps/backend/src/modules/stream/services/hls-access.service.ts
// - The session-bootstrap endpoint used to sign a MANIFEST_ACCESS token for any
//   logged-in user, so the playlist, segments and AES key were fetchable for a
//   lesson the user never bought. This gate resolves the lesson's product and
//   requires a live (non-expired) entitlement before a session/token exists.
// - Port-based + tsx-importable (no Nest parameter decorators in the logic).
// - Zero new deps.
import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';

export interface HlsAccessDbPort {
  courseLesson: {
    findUnique(a: unknown): Promise<{
      id: string;
      section: { course: { productId: string } };
    } | null>;
  };
  entitlement: {
    findFirst(a: unknown): Promise<{ id: string } | null>;
  };
}

@Injectable()
export class HlsAccessService {
  constructor(private readonly db: HlsAccessDbPort) {}

  /**
   * Returns the lesson's productId when the user holds a live entitlement.
   * Throws 404 for an unknown lesson and 403 ENTITLEMENT_REQUIRED otherwise.
   */
  async assertEntitled(userId: string, lessonId: string): Promise<string> {
    if (!userId) {
      throw new ForbiddenException({ code: 'ENTITLEMENT_REQUIRED', message: 'ต้องเข้าสู่ระบบก่อนรับชม' });
    }
    const lesson = await this.db.courseLesson.findUnique({
      where: { id: lessonId },
      include: { section: { include: { course: true } } },
    });
    if (!lesson) throw new NotFoundException('Lesson not found');
    const productId = lesson.section.course.productId;
    // Expiry matters: a lapsed rental/subscription row still exists in the
    // table, so a plain findUnique would keep unlocking the stream.
    const entitlement = await this.db.entitlement.findFirst({
      where: {
        userId,
        productId,
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
      select: { id: true },
    });
    if (!entitlement) {
      throw new ForbiddenException({
        code: 'ENTITLEMENT_REQUIRED',
        message: 'ต้องมีสิทธิ์เข้าถึงคอร์สนี้ก่อนรับชม',
      });
    }
    return productId;
  }
}
