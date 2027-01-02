import { z } from 'zod';
export { EntitlementSchema, type Entitlement } from '@repo/shared';

export const SellerTypeEnum = z.enum(['1P_PLATFORM', '3P_BRAND', '3P_CREATOR']);
export type SellerType = z.infer<typeof SellerTypeEnum>;

export const CartQuoteItemSchema = z.object({
  id: z.string().min(1),
  productId: z.string().min(1),
  title: z.string().min(1),
  price: z.number().nonnegative(),
  quantity: z.number().int().positive(),
  sellerType: SellerTypeEnum.default('1P_PLATFORM'),
  sellerId: z.string().optional(),
});
export type CartQuoteItem = z.infer<typeof CartQuoteItemSchema>;

export const CartQuoteSchema = z.object({
  quoteId: z.string().min(1),
  items: z.array(CartQuoteItemSchema),
  subtotal: z.number().nonnegative(),
  discount: z.number().nonnegative(),
  shipping: z.number().nonnegative(),
  tax: z.number().nonnegative(),
  total: z.number().nonnegative(),
  currency: z.string().default('THB'),
  expiresAt: z.number(),
});
export type CartQuote = z.infer<typeof CartQuoteSchema>;

export const SlipStatusEnum = z.enum(['PENDING', 'APPROVED', 'REJECTED', 'HR06_REVIEW']);
export type SlipStatus = z.infer<typeof SlipStatusEnum>;

export const ProgressSyncEventSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().min(1),
  productId: z.string().min(1),
  lessonId: z.string().optional(),
  kind: z.enum(['EBOOK_PAGE', 'VIDEO_TIMESTAMP']),
  position: z.number().nonnegative(),
  idempotencyKey: z.string().min(1),
  createdAt: z.number(),
  retryCount: z.number().int().nonnegative().default(0),
});
export type ProgressSyncEvent = z.infer<typeof ProgressSyncEventSchema>;
