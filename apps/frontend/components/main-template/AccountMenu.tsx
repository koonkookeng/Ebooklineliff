'use client';

// SSOT — Top-right account menu (user identity + logout) shared by the three
// persona main templates. Pattern mirrors common SaaS/storefront account menus:
// avatar/initials + display name in the top bar, dropdown with account info,
// profile link and a sign-out action that revokes the backend session.
// Canonical: apps/frontend/components/main-template/AccountMenu.tsx

import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  clearSessionCookie,
  setMemoryUser,
} from '../../lib/auth-session';
import {
  isAdminRole,
  personaLoginPath,
  personaRouteOwner,
  type PersonaId,
} from '../../lib/persona-routes';
import { purgePwaUserData } from '../../lib/pwa/cache-purge';
import s from './persona-templates.module.css';

interface AccountUser {
  id: string;
  displayName: string;
  email: string | null;
  avatarUrl: string | null;
  role: string;
}

interface MeResponse {
  user?: {
    id?: unknown;
    displayName?: unknown;
    email?: unknown;
    avatarUrl?: unknown;
    role?: unknown;
  };
}

type LoadState = 'loading' | 'authenticated' | 'anonymous' | 'error';

const PERSONA_LABELS: Record<PersonaId, string> = {
  CLIENT: 'Client',
  CREATOR: 'Creator',
  ADMIN: 'Admin HQ',
};

function roleLabel(role: string | null | undefined, persona: PersonaId): string {
  const normalized = (role ?? '').trim().toUpperCase();
  if (isAdminRole(normalized)) return 'Admin HQ';
  if (normalized === 'SELLER' || normalized === 'INSTRUCTOR') return 'Creator';
  if (normalized === 'MEMBER') return 'Client';
  return PERSONA_LABELS[persona];
}

function initialFor(name: string): string {
  const chars = Array.from(name.trim());
  return chars[0]?.toUpperCase() ?? '?';
}

function UserGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </svg>
  );
}

function LogoutGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <path d="m16 17 5-5-5-5" />
      <path d="M21 12H9" />
    </svg>
  );
}

export function AccountMenu({ persona }: { persona?: PersonaId }) {
  const pathname = usePathname() ?? '/';
  const resolvedPersona: PersonaId = persona ?? personaRouteOwner(pathname) ?? 'CLIENT';
  const [state, setState] = useState<LoadState>('loading');
  const [user, setUser] = useState<AccountUser | null>(null);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    async function loadProfile(): Promise<void> {
      try {
        const res = await fetch('/api/auth/me', {
          method: 'GET',
          credentials: 'same-origin',
          cache: 'no-store',
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        });
        if (cancelled) return;
        if (res.status === 401 || res.status === 403) {
          setState('anonymous');
          return;
        }
        if (!res.ok) {
          setState('error');
          return;
        }
        const data = (await res.json().catch(() => null)) as MeResponse | null;
        const raw = data?.user;
        if (!raw || typeof raw.id !== 'string') {
          setState('error');
          return;
        }
        const email = typeof raw.email === 'string' && raw.email.trim() ? raw.email.trim() : null;
        const displayName =
          typeof raw.displayName === 'string' && raw.displayName.trim()
            ? raw.displayName.trim()
            : email?.split('@')[0] || 'ผู้ใช้งาน';
        const avatarUrl =
          typeof raw.avatarUrl === 'string' && raw.avatarUrl.trim() ? raw.avatarUrl.trim() : null;
        const role = typeof raw.role === 'string' ? raw.role : '';
        const nextUser: AccountUser = { id: raw.id, displayName, email, avatarUrl, role };
        if (cancelled) return;
        setUser(nextUser);
        setAvatarFailed(false);
        setState('authenticated');
        setMemoryUser({ id: nextUser.id, displayName: nextUser.displayName, avatarUrl: nextUser.avatarUrl, role: nextUser.role });
      } catch (err) {
        if (cancelled || (err instanceof DOMException && err.name === 'AbortError')) return;
        setState('error');
      }
    }

    void loadProfile();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [pathname, resolvedPersona]);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: PointerEvent): void {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKeyDown(e: KeyboardEvent): void {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    const timer = window.setTimeout(() => {
      menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]:not([disabled])')?.focus();
    }, 0);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const onMenuKeyDown = useCallback((e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'Home' && e.key !== 'End') return;
    const items = Array.from(
      menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([disabled])') ?? [],
    );
    if (items.length === 0) return;
    e.preventDefault();
    const current = items.indexOf(document.activeElement as HTMLElement);
    let nextIndex = 0;
    if (e.key === 'ArrowDown') nextIndex = (current + 1) % items.length;
    else if (e.key === 'ArrowUp') nextIndex = (current - 1 + items.length) % items.length;
    else if (e.key === 'End') nextIndex = items.length - 1;
    items[nextIndex]?.focus();
  }, []);

  async function handleLogout(): Promise<void> {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
      });
    } catch {
      // The redirect still clears the client-side session cache below.
    } finally {
      // Phase 167 D7: purge tenant caches, IDB queues, push subscription +
      // app badge on logout so no PDPA/financial data survives the session.
      await purgePwaUserData('logout').catch(() => undefined);
      setMemoryUser(null);
      clearSessionCookie();
      setOpen(false);
      window.location.replace(personaLoginPath(resolvedPersona));
    }
  }

  if (state === 'loading') {
    return (
      <div className={s.accountWrap}>
        <span className={`${s.accountTrigger} ${s.accountLoading}`} role="status" aria-label="กำลังตรวจสอบสถานะเข้าสู่ระบบ">
          <span className={`${s.accountAvatar} ${s.accountAvatarAnon}`} aria-hidden="true">
            <UserGlyph />
          </span>
          <span className={s.accountSkeleton} aria-hidden="true" />
        </span>
      </div>
    );
  }

  if (state !== 'authenticated' || !user) {
    const loginHref = personaLoginPath(resolvedPersona);
    if (state === 'anonymous') {
      return (
        <div className={s.accountWrap} data-account-menu={resolvedPersona} data-account-state="anonymous">
          <Link href={loginHref} className={s.accountLogin} aria-label={`เข้าสู่ระบบ ${PERSONA_LABELS[resolvedPersona]}`}>
            <UserGlyph />
            <span>เข้าสู่ระบบ</span>
          </Link>
        </div>
      );
    }
    return (
      <div className={s.accountWrap} data-account-menu={resolvedPersona} data-account-state="error">
        <Link href="/profile" className={s.accountLogin} aria-label="บัญชีผู้ใช้">
          <UserGlyph />
          <span>บัญชีผู้ใช้</span>
        </Link>
      </div>
    );
  }

  const showImage = Boolean(user.avatarUrl) && !avatarFailed;
  const label = roleLabel(user.role, resolvedPersona);

  return (
    <div className={s.accountWrap} ref={wrapRef} data-account-menu={resolvedPersona} data-account-state="authenticated">
      <button
        ref={triggerRef}
        type="button"
        className={s.accountTrigger}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={`บัญชีของ ${user.displayName} — เปิดเมนูบัญชี`}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setOpen(true);
          }
        }}
      >
        <span className={`${s.accountAvatar} ${showImage ? '' : s.accountAvatarInitial}`} aria-hidden="true">
          {showImage && user.avatarUrl ? (
            <img src={user.avatarUrl} alt="" referrerPolicy="no-referrer" onError={() => setAvatarFailed(true)} />
          ) : (
            initialFor(user.displayName)
          )}
        </span>
        <span className={s.accountMeta}>
          <strong className={s.accountName}>{user.displayName}</strong>
          <span className={s.accountRole}>{label}</span>
        </span>
        <span className={s.accountChevron} aria-hidden="true">▾</span>
      </button>

      {open ? (
        <div
          ref={menuRef}
          id={menuId}
          className={s.accountMenu}
          role="menu"
          aria-label="เมนูบัญชี"
          onKeyDown={onMenuKeyDown}
        >
          <div className={s.accountMenuHead}>
            <span className={`${s.accountAvatar} ${s.accountAvatarLg} ${showImage ? '' : s.accountAvatarInitial}`} aria-hidden="true">
              {showImage && user.avatarUrl ? (
                <img src={user.avatarUrl} alt="" referrerPolicy="no-referrer" onError={() => setAvatarFailed(true)} />
              ) : (
                initialFor(user.displayName)
              )}
            </span>
            <span className={s.accountMenuHeadText}>
              <strong>{user.displayName}</strong>
              <span>{user.email ?? label}</span>
            </span>
          </div>
          <div className={s.accountMenuDivider} role="separator" />
          <Link href="/profile" role="menuitem" className={s.accountMenuItem} onClick={() => setOpen(false)}>
            <span className={s.accountMenuIcon} aria-hidden="true"><UserGlyph /></span>
            <span>โปรไฟล์ของฉัน</span>
          </Link>
          <button
            type="button"
            role="menuitem"
            className={`${s.accountMenuItem} ${s.accountLogout}`}
            onClick={handleLogout}
            disabled={loggingOut}
          >
            <span className={s.accountMenuIcon} aria-hidden="true"><LogoutGlyph /></span>
            <span>{loggingOut ? 'กำลังออกจากระบบ…' : 'ออกจากระบบ'}</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}

export default AccountMenu;
