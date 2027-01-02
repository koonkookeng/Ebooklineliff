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
