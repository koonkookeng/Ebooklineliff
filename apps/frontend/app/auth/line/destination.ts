// Client home is the default landing page after LIFF auto-login. Only
// same-origin absolute paths are allowed (never protocol-relative URLs),
// and auth/entry routes are never a valid destination.
export function safeDestination(raw: string | null | undefined): string {
  if (!raw) return '/storefront';
  const value = raw.trim();
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return '/storefront';
  if (/[\u0000-\u001f]/.test(value)) return '/storefront';
  if (value === '/' || value.startsWith('/?')) return '/storefront';
  if (/^\/(auth|api|login|signup|scan-login)(\/|\?|$)/i.test(value)) return '/storefront';
  return value;
}
