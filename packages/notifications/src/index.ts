// SSOT Phase 171 — Unified Notifications package barrel (4-layer DDD)
// Canonical: packages/notifications/src/index.ts
export * from './domain/notification.types';
export * from './domain/quiet-hours.policy';
export * from './domain/push-subscription.schema';
export * from './application/notification-center.service';
export * from './application/push-lifecycle.service';
export * from './application/consent-quiet-hours.service';
export * from './infrastructure/notification.api';
export * from './infrastructure/push-permission.adapter';
export * from './infrastructure/badge.adapter';
export * from './infrastructure/broadcast-channel.adapter';
export * from './infrastructure/notification-outbox';
export { NotificationCenterView } from './presentation/NotificationCenterView';
export type { NotificationCenterViewProps } from './presentation/NotificationCenterView';
export { NotificationTabs } from './presentation/NotificationTabs';
export { NotificationItemCard } from './presentation/NotificationItemCard';
export { PushConsentSheet } from './presentation/PushConsentSheet';
export { NotificationBellPopover } from './presentation/NotificationBellPopover';
