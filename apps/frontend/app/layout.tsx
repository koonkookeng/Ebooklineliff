// SSOT Phase 001 §6.2 — root layout with multi-tenant provider
// Phase 062/141: PwaOfflineHost + PlatformProvider.
// Phase 167: tenant/persona shell provider, manifest/theme metadata, install
// banner, safe update toast and in-app push consent banner (zero new deps).
import type { Metadata, Viewport } from 'next';
import './globals.css';
import { TenantProvider } from '@/components/providers/tenant-provider';
// Phase 140 (WLF): capability context shared by the LIFF and Web shells.
import { PlatformProvider } from '../platform/presentation/platform-provider';
// Phase 062: single PWA offline host (SW registration + offline banner).
import { PwaOfflineHost } from '@/components/pwa/PwaOfflineHost';
// Phase 167: adaptive app-shell providers + PWA chrome.
import { TenantShellProvider } from '@/components/app-shell/TenantShellProvider';
import { PwaInstallBanner } from '@/components/app-shell/PwaInstallBanner';
import { PwaUpdateToast } from '@/components/app-shell/PwaUpdateToast';
import { PushConsentBanner } from '@/components/pwa/PushConsentBanner';

export const metadata: Metadata = {
  title: 'kookoobook — E-Book, Course & Social Commerce Platform',
  description: 'kookoobook — Next-Gen Multi-Tenant Platform powered by LINE LIFF',
  applicationName: 'Omni-Apex',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Omni-Apex',
  },
  formatDetection: { telephone: false },
  icons: {
    icon: [
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#0B1220',
};

// The edge CSP is nonce-based (`strict-dynamic`): Next can only stamp the
// per-request nonce onto its scripts when the page is rendered per request.
// A statically prerendered page ships nonce-less scripts that `strict-dynamic`
// blocks, so the app would render the SSR fallback and never hydrate.
export const dynamic = 'force-dynamic';

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th" suppressHydrationWarning>
      <body className="antialiased min-h-screen bg-background text-foreground">
        <TenantProvider>
          <PlatformProvider>
            <TenantShellProvider>
              <PwaOfflineHost />
              <PwaInstallBanner />
              <PwaUpdateToast />
              <PushConsentBanner />
              {children}
            </TenantShellProvider>
          </PlatformProvider>
        </TenantProvider>
      </body>
    </html>
  );
}
