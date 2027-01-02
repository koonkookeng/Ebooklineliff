// SSOT Phase 168 — Client PWA Constants & Route Groups (49 routes)
// Canonical: apps/frontend/domain/client-pwa/constants/client-pwa.constants.ts

export const CLIENT_PWA_DB_NAME = 'omni-apex-client-v1';
export const CLIENT_PWA_DB_VERSION = 1;

export const HR06_TOLERANCE_META = {
  tolerancePercent: 0.05, // ±5%
  maxAutoApprovalAmount: 50000,
  currency: 'THB',
};

export const CACHE_POLICIES = {
  STATIC_ASSETS: 'CacheFirst',
  CATALOG: 'StaleWhileRevalidate',
  LIBRARY: 'NetworkFirst', // 3s timeout
  ORDERS: 'NetworkFirst', // 3s timeout
  CART: 'NetworkOnly',
  CHECKOUT: 'NetworkOnly',
  WALLET: 'NetworkOnly',
  RECEIPT: 'NetworkOnly',
  FINANCE: 'NetworkOnly',
} as const;

export const ROUTE_GROUPS = {
  entry: [
    '/',
    '/login',
    '/login/success',
    '/auth',
    '/auth/qr-login',
    '/scan-login',
    '/consent',
    '/maintenance',
  ],
  storefront: [
    '/storefront',
    '/catalog',
    '/search',
    '/pdp/[slug]',
    '/recommendations',
    '/flash-sale',
    '/campaigns',
    '/share',
    '/share/preview',
    '/resolve',
  ],
  commerce: [
    '/cart',
    '/cart/recover',
    '/checkout',
    '/checkout/address',
    '/checkout/[orderId]',
    '/checkout/payment',
    '/checkout/slip-upload',
    '/wallet',
    '/receipt/[orderId]',
  ],
  learning: [
    '/library',
    '/orders',
    '/orders/[id]/tracking',
    '/reader/[productId]',
    '/reader/[productId]/social',
    '/preview/[productId]',
    '/player/[lessonId]',
    '/course/[courseId]/lesson/[lessonId]',
    '/quiz/[lessonId]',
    '/ai-chat/[productId]',
    '/live/[sessionId]',
    '/verify/cert/[id]',
  ],
  social: [
    '/profile',
    '/profile/kyc',
    '/affiliate',
    '/gamification',
    '/squads',
    '/squads/[squadId]',
    '/support',
    '/dispute',
    '/security/unusual-activity',
    '/tax',
    '/b2b/claim',
    '/gift/send',
    '/gift/claim',
    '/group-buy/[roomId]',
  ],
  public: [
    '/verify/certificate/[certificateNo]',
  ],
} as const;

export const ALL_CLIENT_ROUTES = [
  ...ROUTE_GROUPS.entry,
  ...ROUTE_GROUPS.storefront,
  ...ROUTE_GROUPS.commerce,
  ...ROUTE_GROUPS.learning,
  ...ROUTE_GROUPS.social,
  ...ROUTE_GROUPS.public,
]; // Canonical Client PWA route table (all routes listed in Phase 168 spec)
