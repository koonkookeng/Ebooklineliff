// SSOT Phase 001 §6 — Next.js 15 App Router config
// Phase 029 §6.1 — split-chunks guard (initial bundle < 2MB, heavy engines async).
// NOTE: no @next/bundle-analyzer dep (zero-new-deps policy); CI enforces the
// 2MB ceiling via scripts/check-bundle-size.ts against the same BUNDLE_MAX_BYTES.
import type { NextConfig } from 'next';
import path from 'node:path';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // dev and production builds must never share an output directory: a running
  // `next dev` rewrites `.next` while `next build` reads it, which drops route
  // entries and surfaces as "Invariant: no direct app page entry found for ...".
  // Production keeps `.next` (Dockerfile + turbo outputs); dev uses `.next-dev`.
  distDir: process.env.NEXT_DIST_DIR ?? (process.env.NODE_ENV === 'development' ? '.next-dev' : '.next'),
  // Container/runtime artifact: .next/standalone + .next/static + public
  // (see apps/frontend/Dockerfile). Keeps the production image small.
  output: 'standalone',
  // The repo-level .eslintrc.js targets Node sources and lacks the Next/browser
  // plugins, so running ESLint inside `next build` fails on browser globals.
  // Linting remains available via `pnpm lint` / `pnpm --filter ... typecheck`.
  eslint: { ignoreDuringBuilds: true },
  experimental: {
    optimizePackageImports: ['lucide-react', 'recharts', 'react-hook-form'],
  },
  // Phase 170 §1/§5 — finance/oversight route segments & BFFs are never
  // cacheable by the browser or shared caches (NetworkOnly contract).
  async headers() {
    const noStorePaths = [
      '/admin/:path*',
      '/finance/:path*',
      '/financial-clearinghouse/:path*',
      '/users/:path*',
      '/hr-dashboard/:path*',
      '/moderation/:path*',
      '/super-admin/:path*',
      '/sandbox/:path*',
      '/fulfillment/batch-print/:path*',
      '/notifications/:path*',
      '/dashboard/audit-logs/:path*',
      '/dashboard/storage-management/:path*',
      // Phase 172 Gate 3 — zero-cache financial routes (pages + mutations).
      '/checkout/:path*',
      '/wallet/:path*',
      '/receipt/:path*',
      '/receipts/:path*',
      '/seller/finance/:path*',
      '/seller/payout/:path*',
      '/payout-center/:path*',
      '/api/v1/admin/:path*',
      '/api/v1/finance/:path*',
      '/api/v1/clearing/:path*',
      '/api/v1/kyc/:path*',
      '/api/v1/ledger/:path*',
      '/api/v1/slip/:path*',
      '/api/v1/pdpa/:path*',
      '/api/v1/payout/:path*',
      '/api/v1/payment/:path*',
      '/api/v1/creator/payout/:path*',
      '/api/v1/affiliate/payout/:path*',
      '/api/v1/merchant/payout/:path*',
      '/api/notifications/:path*',
      '/api/checkout/:path*',
      '/api/wallet/:path*',
      '/api/receipts/:path*',
      '/api/payment/:path*',
    ];
    return [
      ...noStorePaths.map((source) => ({
        source,
        headers: [
          { key: 'Cache-Control', value: 'no-store, no-cache, must-revalidate, max-age=0' },
          { key: 'Pragma', value: 'no-cache' },
          { key: 'Expires', value: '0' },
        ],
      })),
      // Phase 172 Gate 1: service worker must always revalidate so canary
      // updates activate promptly, and is allowed to control the whole origin.
      {
        source: '/sw.js',
        headers: [
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Pragma', value: 'no-cache' },
          { key: 'Expires', value: '0' },
          { key: 'Service-Worker-Allowed', value: '/' },
        ],
      },
    ];
  },
  webpack: (config, { isServer, webpack }) => {
    // Phase 171: workspace source package resolved directly (zero runtime deps
    // beyond zod; avoids a new pnpm install symlink for @repo/notifications).
    config.resolve = config.resolve ?? {};
    config.resolve.alias = {
      ...(config.resolve.alias ?? {}),
      '@repo/notifications': path.resolve(__dirname, '../../packages/notifications/src'),
    };
    if (!isServer) {
      // @repo/shared is a single CJS barrel; browser bundles only need its
      // Zod contracts. Node-only hashing helpers must not pull node:crypto
      // into the client graph (they are never invoked client-side).
      // `resolve.alias` alone does not intercept the `node:` scheme, so use
      // IgnorePlugin, which runs before module resolution.
      config.resolve = config.resolve ?? {};
      config.resolve.alias = { ...(config.resolve.alias ?? {}), 'node:crypto': false };
      config.plugins.push(new webpack.IgnorePlugin({ resourceRegExp: /^node:crypto$/ }));
      config.optimization.splitChunks = {
        chunks: 'all',
        maxInitialRequests: 25,
        minSize: 20000,
        maxSize: 500000,
        cacheGroups: {
          default: false,
          vendors: false,
          framework: {
            name: 'framework',
            test: /[/\\]node_modules[/\\](react|react-dom|next)[/\\]/,
            priority: 40,
            chunks: 'all',
          },
          readerCanvas: {
            name: 'reader-canvas',
            test: /[/\\]components[/\\]reader[/\\]/,
            priority: 30,
            chunks: 'async',
          },
          hlsPlayer: {
            name: 'hls-player',
            test: /[/\\]node_modules[/\\](hls\.js|video\.js)[/\\]/,
            priority: 30,
            chunks: 'async',
          },
          commons: {
            name: 'commons',
            minChunks: 2,
            priority: 20,
          },
        },
      };
    }
    return config;
  },
};

export default nextConfig;
