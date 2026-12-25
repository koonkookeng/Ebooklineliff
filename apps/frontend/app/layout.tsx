// SSOT Phase 001 §6.2 — root layout with multi-tenant provider
import type { Metadata } from 'next';
import './globals.css';
import { TenantProvider } from '@/components/providers/tenant-provider';
// Phase 140 (WLF): capability context shared by the LIFF and Web shells.
import { PlatformProvider } from '../platform/presentation/platform-provider';
// Phase 062: single PWA offline host (SW registration + offline banner).
import { PwaOfflineHost } from '@/components/pwa/PwaOfflineHost';

export const metadata: Metadata = {
  title: 'kookoobook — E-Book, Course & Social Commerce Platform',
  description: 'kookoobook — Next-Gen Multi-Tenant Platform powered by LINE LIFF',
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
            <PwaOfflineHost />
            {children}
          </PlatformProvider>
        </TenantProvider>
      </body>
    </html>
  );
}
