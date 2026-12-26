#!/usr/bin/env node
// SSOT — LINE OA rich menu for kookoobook client login entry.
// Canonical: scripts/ops/line-rich-menu.mjs
//
// Creates (idempotently, by menu name) the default rich menu on the LINE
// Official Account (@zlw8043k) whose tap areas auto-login the user through the
// LINE MINI App (LIFF) and land on the account role's own frontend:
//   [เข้าสู่ระบบอัตโนมัติ] [หน้าร้าน] [คลังของฉัน] [มินิแอป]
// Every panel opens the LIFF URL with `?next=<client route>`: inside LINE the
// LIFF app is already authenticated, exchanges the LINE ID token for a
// platform session cookie and redirects to the role's frontend home
// (CLIENT /storefront, CREATOR /merchant, ADMIN /admin), preserving the
// requested client route only for CLIENT accounts.
// When no LIFF id is configured it falls back to the public web origin.
//
// Usage:
//   node scripts/ops/line-rich-menu.mjs [--dry-run] [--image path.jpg]
// Env (from .env): LINE_CHANNEL_ACCESS_TOKEN (OA long-lived token),
//   WEB_APP_URL (public origin), NEXT_PUBLIC_LINE_LIFF_ID (MINI App LIFF id),
//   ADMIN_LINE_USER_ID (optional: also link the menu to the operator user).
import { readFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const API = 'https://api.line.me';
// Rich-menu image upload/download live on the data host (api-data.line.me),
// not api.line.me — posting there returns 404.
const DATA_API = 'https://api-data.line.me';

function envFromFile(key, file = '.env') {
  if (!existsSync(file)) return undefined;
  const line = readFileSync(file, 'utf8')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find((l) => l.startsWith(`${key}=`));
  return line ? line.slice(key.length + 1).replace(/^["']|["']$/g, '') : undefined;
}

function env(key) {
  return process.env[key] ?? envFromFile(key);
}

const dryRun = process.argv.includes('--dry-run');
const imageArg = process.argv.indexOf('--image');
const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const imagePath =
  imageArg >= 0
    ? resolve(process.argv[imageArg + 1])
    : resolve(repoRoot, 'scripts/ops/assets/line-richmenu.jpg');

const token = env('LINE_CHANNEL_ACCESS_TOKEN');
const base = (env('WEB_APP_URL') ?? '').trim().replace(/\/+$/, '');
const liffId = env('NEXT_PUBLIC_LINE_LIFF_ID') ?? env('LIFF_ID') ?? '';
const adminUserId = env('ADMIN_LINE_USER_ID');

if (!token) throw new Error('LINE_CHANNEL_ACCESS_TOKEN is required (set it in .env)');
if (!base) throw new Error('WEB_APP_URL is required (public origin, e.g. https://<tunnel>)');
if (!existsSync(imagePath)) throw new Error(`rich menu image not found: ${imagePath}`);

const MENU_NAME = 'kookoobook-login-client';
// Image layout (2500x843): 4 panels, gap 18, panel y=185 h=634 (see asset).
const GAP = 18;
const PANEL_W = 602;
const PANEL_TOP = 185;
const PANEL_H = 634;
const area = (index, uri, label) => ({
  bounds: { x: GAP + index * (PANEL_W + GAP), y: PANEL_TOP, width: PANEL_W, height: PANEL_H },
  action: { type: 'uri', label, uri },
});

const liffUrl = (next) =>
  liffId
    ? `https://miniapp.line.me/${liffId}?next=${encodeURIComponent(next)}`
    : `${base}${next}`;

const richMenu = {
  size: { width: 2500, height: 843 },
  selected: true,
  name: MENU_NAME,
  chatBarText: 'เข้าสู่ระบบ',
  areas: [
    area(0, liffUrl('/storefront'), 'เข้าสู่ระบบอัตโนมัติ'),
    area(1, liffUrl('/storefront'), 'หน้าร้าน'),
    area(2, liffUrl('/library'), 'คลังของฉัน'),
    area(3, liffUrl('/storefront'), 'มินิแอป'),
  ],
};

async function call(method, path, body, extraHeaders = {}, base = API) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...extraHeaders },
    body: body === undefined ? undefined : typeof body === 'string' || body instanceof FormData || body instanceof Uint8Array ? body : JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* non-json */ }
  if (!res.ok) {
    throw new Error(`${method} ${path} -> ${res.status}: ${text.slice(0, 300)}`);
  }
  return json;
}

async function main() {
  console.log(`[richmenu] base=${base} liff=${liffId || '(none)'} image=${imagePath}`);
  if (dryRun) {
    console.log('[richmenu] DRY RUN payload:', JSON.stringify(richMenu, null, 2));
    return;
  }

  const list = await call('GET', '/v2/bot/richmenu/list');
  const menus = Array.isArray(list?.richmenus) ? list.richmenus : [];
  for (const menu of menus) {
    if (menu.name === MENU_NAME && menu.richMenuId) {
      console.log(`[richmenu] deleting previous ${menu.richMenuId} (${MENU_NAME})`);
      await call('DELETE', `/v2/bot/richmenu/${menu.richMenuId}`).catch((e) => console.log('[richmenu] delete skipped:', e.message));
    }
  }

  const created = await call('POST', '/v2/bot/richmenu', richMenu, { 'Content-Type': 'application/json' });
  const richMenuId = created?.richMenuId;
  if (!richMenuId) throw new Error(`create rich menu failed: ${JSON.stringify(created)}`);
  console.log(`[richmenu] created ${richMenuId}`);

  // Binary upload to the data host with the image's own content type.
  const bytes = readFileSync(imagePath);
  const contentType = imagePath.endsWith('.png') ? 'image/png' : 'image/jpeg';
  await call('POST', `/v2/bot/richmenu/${richMenuId}/content`, new Uint8Array(bytes), { 'Content-Type': contentType }, DATA_API);
  console.log('[richmenu] image uploaded');

  await call('POST', `/v2/bot/user/all/richmenu/${richMenuId}`);
  console.log('[richmenu] set as default rich menu for all users');
  if (adminUserId) {
    await call('POST', `/v2/bot/user/${adminUserId}/richmenu/${richMenuId}`)
      .then(() => console.log(`[richmenu] linked to operator user ${adminUserId}`))
      .catch((e) => console.log('[richmenu] operator link skipped:', e.message));
  }

  const detail = await call('GET', `/v2/bot/richmenu/${richMenuId}`);
  const def = await call('GET', '/v2/bot/user/all/richmenu').catch(() => null);
  console.log('[richmenu] default:', def?.richMenuId ?? '(unavailable)');
  console.log('[richmenu] areas:', JSON.stringify(detail?.areas?.map((a) => a.action?.uri) ?? []));
}

main().catch((err) => {
  console.error(`[richmenu] ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
