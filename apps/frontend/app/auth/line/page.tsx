// SSOT — LINE LIFF auto-login entry for the OA rich menu button.
// Rich menu button → https://miniapp.line.me/{liffId}/auth/line?next=/storefront
// Inside LINE the LIFF app is already authenticated with the user's LINE
// account: we request a fresh ID token, exchange it for a platform session
// cookie (HttpOnly, set by the BFF), then land on the account role's frontend
// home (CLIENT → /storefront, CREATOR → /merchant, ADMIN → /admin).
// Outside LINE the page falls back to the standard LINE web OAuth flow.
import { headers } from 'next/headers';
import { AutoLoginClient } from './auto-login';
import { safeDestination } from './destination';
import styles from './line-auto-login.module.css';

export const metadata = {
  title: 'เข้าสู่ระบบอัตโนมัติ — kookoobook',
  robots: { index: false, follow: false },
};

const TENANT_RE = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

export default async function LineAutoLoginPage({
  searchParams,
}: {
  searchParams?: Promise<{ tenant?: string; next?: string }>;
}) {
  const query = (await searchParams) ?? {};
  const headerStore = await headers();
  const rawTenant = query.tenant ?? headerStore.get('x-tenant-identifier') ?? 'default';
  const tenant = TENANT_RE.test(rawTenant) ? rawTenant : 'default';
  const next = query.next ? safeDestination(query.next) : '';
  const liffId =
    process.env.NEXT_PUBLIC_LINE_LIFF_ID ??
    process.env.NEXT_PUBLIC_LIFF_ID ??
    process.env.NEXT_PUBLIC_DEFAULT_LIFF_ID ??
    process.env.LIFF_ID ??
    '';

  return (
    <main className={styles.page} aria-label="LINE auto login">
      <AutoLoginClient liffId={liffId} tenant={tenant} next={next} />
    </main>
  );
}
