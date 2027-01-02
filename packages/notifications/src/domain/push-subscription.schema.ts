// SSOT Phase 171 §2/§4 — Zod schemas for VAPID subscriptions & preferences
// Canonical: packages/notifications/src/domain/push-subscription.schema.ts
import { z } from 'zod';

export const NotificationPersonaEnum = z.enum(['CLIENT', 'CREATOR', 'ADMIN']);
export const NotificationCategoryFilterEnum = z.enum([
  'ORDERS_LEARNING',
  'FINANCE_SLIP',
  'SYSTEM_SECURITY',
]);
export const NotificationSeverityEnum = z.enum([
  'INFO',
  'WARNING',
  'HIGH',
  'CRITICAL_SECURITY',
]);

export const NotificationFeedItemSchema = z.object({
  id: z.string().min(1),
  tenantId: z.string().min(1),
  persona: NotificationPersonaEnum,
  category: NotificationCategoryFilterEnum,
  severity: NotificationSeverityEnum,
  title: z.string().min(1),
  bodyMasked: z.string(),
  deepLink: z.string().min(1).startsWith('/'),
  traceId: z.string().min(1),
  readAt: z.string().nullable(),
  createdAt: z.string().min(1),
  requiresStepUp: z.boolean().optional(),
});

export const NotificationFeedPageSchema = z.object({
  items: z.array(NotificationFeedItemSchema),
  nextCursor: z.string().nullable(),
  unreadBadgeCount: z.number().int().nonnegative(),
});

export const NotificationQuietHoursSchema = z.object({
  enabled: z.boolean(),
  startTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
  endTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
  timezone: z.string().min(1),
});

export const NotificationPreferenceSchema = z.object({
  pushEnabled: z.boolean(),
  quietHours: NotificationQuietHoursSchema,
  categories: z.object({
    ORDERS_LEARNING: z.boolean(),
    FINANCE_SLIP: z.boolean(),
    SYSTEM_SECURITY: z.boolean(),
  }),
  criticalSecurityBypass: z.literal(true),
  serverUnreadBadgeCount: z.number().int().nonnegative(),
});

export const VapidSubscriptionKeysSchema = z.object({
  p256dh: z.string().min(1),
  auth: z.string().min(1),
});

export const PushSubscriptionInputSchema = z.object({
  endpoint: z.string().url().startsWith('https://'),
  keys: VapidSubscriptionKeysSchema,
  expirationTime: z.number().nullable().optional(),
  tenantId: z.string().min(1),
  persona: NotificationPersonaEnum,
  deviceId: z.string().min(1),
});

export const PushSubscriptionRecordSchema = PushSubscriptionInputSchema.extend({
  id: z.string().min(1),
  createdAt: z.string().optional(),
  rotatedFrom: z.string().optional(),
});

export const NotificationPreferenceUpdateSchema = z.object({
  pushEnabled: z.boolean(),
  quietHours: NotificationQuietHoursSchema,
  categories: z.object({
    ORDERS_LEARNING: z.boolean(),
    FINANCE_SLIP: z.boolean(),
    SYSTEM_SECURITY: z.boolean(),
  }),
  criticalSecurityBypass: z.literal(true),
});

export type PushSubscriptionInput = z.infer<typeof PushSubscriptionInputSchema>;
export type PushSubscriptionRecord = z.infer<typeof PushSubscriptionRecordSchema>;
export type NotificationPreferenceUpdate = z.infer<typeof NotificationPreferenceUpdateSchema>;

export const VapidConfigSchema = z.object({
  vapidPublicKey: z.string().min(1),
});

export type VapidConfig = z.infer<typeof VapidConfigSchema>;
