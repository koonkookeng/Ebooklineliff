// SSOT Phase 003 §1.3 — LINE LIFF provisioning + profile/address book service
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../infra/database/prisma.service';
import { UserAddressSchema, type UserAddressInput } from '@repo/shared';

@Injectable()
export class IdentityService {
  constructor(private readonly prisma: PrismaService) {}

  // Atomic upsert on lineUserId — default MEMBER / NOT_SUBMITTED via Prisma defaults
  provisionFromLineLogin(lineUserId: string, displayName: string, avatarUrl?: string) {
    return this.prisma.user.upsert({
      where: { lineUserId },
      update: { displayName, ...(avatarUrl ? { avatarUrl } : {}) },
      create: { lineUserId, displayName, avatarUrl },
    });
  }

  getProfile(userId: string) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      include: { addresses: true, kycDetail: true },
    });
  }

  updateProfile(userId: string, data: { displayName?: string; avatarUrl?: string; phone?: string }) {
    return this.prisma.user.update({ where: { id: userId }, data });
  }

  async upsertAddress(userId: string, input: UserAddressInput) {
    const validated = UserAddressSchema.parse(input);
    // Default-flag flip + write are one transaction: concurrent saves must not
    // leave two addresses marked default.
    return this.prisma.$transaction(async (tx) => {
      if (validated.id) {
        const { id, ...rest } = validated;
        // IDOR guard: an address id from another user must never be updatable,
        // nor may ownership be transferred by including userId in the data.
        const owned = await tx.userAddress.findFirst({ where: { id, userId } });
        if (!owned) throw new NotFoundException('Address not found');
        if (validated.isDefault) {
          await tx.userAddress.updateMany({
            where: { userId, isDefault: true },
            data: { isDefault: false },
          });
        }
        return tx.userAddress.update({ where: { id }, data: rest });
      }
      if (validated.isDefault) {
        await tx.userAddress.updateMany({
          where: { userId, isDefault: true },
          data: { isDefault: false },
        });
      }
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { id: _ignored, ...rest } = validated;
      return tx.userAddress.create({ data: { ...rest, userId } });
    });
  }

  deleteAddress(userId: string, addressId: string) {
    return this.prisma.userAddress.deleteMany({ where: { id: addressId, userId } });
  }
}
