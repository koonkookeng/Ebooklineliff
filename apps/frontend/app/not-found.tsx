// SSOT Phase 165 §2/§6.1 — 404 page with the same tenant theme tokens.
// Canonical: apps/frontend/app/not-found.tsx
// - Server component (no client state needed): 404 + search entry point.
// - Token-only styling, 44px targets, trilingual copy (Thai/English/Chinese).
import React from 'react';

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
};

const primaryButtonStyle: React.CSSProperties = {
  ...buttonStyle,
  border: '1px solid var(--primary)',
  background: 'var(--primary)',
  color: 'var(--primary-foreground)',
};

export default function NotFound() {
  return (
    <main
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '100dvh',
        padding: 24,
        background: 'var(--background)',
        color: 'var(--foreground)',
        fontFamily: 'var(--font-tenant)',
      }}
    >
      <section
        aria-labelledby="not-found-title"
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
        <p aria-hidden="true" style={{ margin: 0, color: 'var(--muted-foreground)', fontSize: 'var(--text-sm)' }}>
          404
        </p>
        <h1
          id="not-found-title"
          tabIndex={-1}
          lang="th"
          style={{ margin: 0, fontSize: 'var(--text-2xl)' }}
        >
          ไม่พบหน้านี้
        </h1>
        <p lang="th" style={{ color: 'var(--muted-foreground)' }}>
          หน้าที่คุณค้นหาอาจถูกย้ายหรือถูกลบไปแล้ว
        </p>
        <p lang="en" style={{ color: 'var(--muted-foreground)' }}>
          Page not found — it may have moved or been removed.
        </p>
        <p lang="zh-CN" style={{ color: 'var(--muted-foreground)' }}>
          找不到页面，它可能已被移动或删除。
        </p>
        <form action="/search" method="get" role="search" style={{ display: 'flex', gap: 8, marginTop: 16 }}>
          <label htmlFor="not-found-query" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden' }}>
            ค้นหา / Search / 搜索
          </label>
          <input
            id="not-found-query"
            name="q"
            type="search"
            placeholder="ค้นหา / Search / 搜索"
            style={{
              flex: 1,
              minHeight: 44,
              padding: '0 12px',
              borderRadius: 'var(--radius)',
              border: '1px solid var(--border)',
              background: 'var(--background)',
              color: 'var(--foreground)',
              font: 'inherit',
            }}
          />
          <button type="submit" style={primaryButtonStyle}>
            ค้นหา / Search / 搜索
          </button>
        </form>
        <div
          role="group"
          aria-label="Recovery actions"
          style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}
        >
          <a href="/" style={primaryButtonStyle}>
            กลับหน้าหลัก / Go home / 返回首页
          </a>
          <a href="/search" style={buttonStyle}>
            ลองใหม่ / Retry / 重试
          </a>
          <a href="/support" style={buttonStyle}>
            ติดต่อฝ่ายสนับสนุน / Contact support / 联系客服
          </a>
        </div>
      </section>
    </main>
  );
}
