// SSOT Phase 165 §2/§6.1 — root error boundary (ERROR → RETRY | GO_HOME | CONTACT_SUPPORT)
// Canonical: apps/frontend/app/global-error.tsx
// - Must be a client component and render its own <html>/<body> (Next.js contract).
// - Token-only styling (tenant theme CSS variables), 44px targets, focus moved
//   to the heading so keyboard/screen-reader users land on the error message.
// - Trilingual copy: Thai (default), English and Chinese (no i18n runtime yet).
'use client';

import React, { useEffect, useRef } from 'react';
import './globals.css';

const buttonStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  minHeight: 44,
  minWidth: 44,
  padding: '0 16px',
  borderRadius: 'var(--radius)',
  border: '1px solid var(--border)',
  background: 'var(--surface)',
  color: 'var(--foreground)',
  font: 'inherit',
  textDecoration: 'none',
  cursor: 'pointer',
};

const primaryButtonStyle: React.CSSProperties = {
  ...buttonStyle,
  border: '1px solid var(--primary)',
  background: 'var(--primary)',
  color: 'var(--primary-foreground)',
};

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <html lang="th">
      <body
        style={{
          margin: 0,
          minHeight: '100dvh',
          background: 'var(--background)',
          color: 'var(--foreground)',
          fontFamily: 'var(--font-tenant)',
        }}
      >
        <main
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            minHeight: '100dvh',
            padding: 24,
          }}
        >
          <section
            role="alert"
            aria-labelledby="global-error-title"
            style={{
              width: '100%',
              maxWidth: '32rem',
              padding: 24,
              borderRadius: 'var(--radius-lg)',
              border: '1px solid var(--border)',
              background: 'var(--surface)',
              boxShadow: 'var(--shadow-md)',
            }}
          >
            <h1
              id="global-error-title"
              ref={headingRef}
              tabIndex={-1}
              lang="th"
              style={{ margin: 0, fontSize: 'var(--text-2xl)' }}
            >
              เกิดข้อผิดพลาด
            </h1>
            <p lang="th" style={{ color: 'var(--muted-foreground)' }}>
              ไม่สามารถแสดงหน้านี้ได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง
            </p>
            <p lang="en" style={{ color: 'var(--muted-foreground)' }}>
              Something went wrong while rendering this page. Please try again.
            </p>
            <p lang="zh-CN" style={{ color: 'var(--muted-foreground)' }}>
              页面出现错误，请重试。
            </p>
            {error.digest ? (
              <p style={{ color: 'var(--muted-foreground)', fontSize: 'var(--text-xs)' }}>
                Reference: <code>{error.digest}</code>
              </p>
            ) : null}
            <div
              role="group"
              aria-label="Recovery actions"
              style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 16 }}
            >
              <button type="button" onClick={() => reset()} style={primaryButtonStyle}>
                ลองใหม่ / Retry / 重试
              </button>
              <a href="/" style={buttonStyle}>
                กลับหน้าหลัก / Go home / 返回首页
              </a>
              <a href="/support" style={buttonStyle}>
                ติดต่อฝ่ายสนับสนุน / Contact support / 联系客服
              </a>
            </div>
          </section>
        </main>
      </body>
    </html>
  );
}
