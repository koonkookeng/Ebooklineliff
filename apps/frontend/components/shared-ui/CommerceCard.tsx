'use client';

import React from 'react';

export type EntitlementKind = 'DIGITAL' | 'PHYSICAL' | 'HYBRID' | 'COURSE' | 'EBOOK';

const BADGE_COLORS: Record<EntitlementKind, string> = {
  DIGITAL: '#2563eb',
  PHYSICAL: '#b45309',
  HYBRID: '#7c3aed',
  COURSE: '#059669',
  EBOOK: '#0f766e',
};

export function EntitlementBadge({ kind }: { kind: EntitlementKind }) {
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        minHeight: 24,
        padding: '2px 10px',
        borderRadius: 999,
        fontSize: 11,
        fontWeight: 700,
        color: '#fff',
        background: BADGE_COLORS[kind],
      }}
      aria-label={`ประเภท ${kind}`}
    >
      {kind}
    </span>
  );
}

interface CommerceCardProps {
  title: string;
  subtitle?: string;
  kind?: EntitlementKind;
  priceLabel?: string;
  imageUrl?: string | null;
  href?: string;
  moderationBlocked?: boolean;
  footer?: React.ReactNode;
}

export function CommerceCard({
  title,
  subtitle,
  kind,
  priceLabel,
  imageUrl,
  href,
  moderationBlocked,
  footer,
}: CommerceCardProps) {
  const body = (
    <article
      style={{
        border: '1px solid rgba(148,163,184,0.24)',
        borderRadius: 16,
        overflow: 'hidden',
        background: 'rgba(15,23,42,0.35)',
      }}
    >
      {imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={imageUrl} alt={title} loading="lazy" style={{ width: '100%', aspectRatio: '4 / 5', objectFit: 'cover' }} />
      ) : null}
      <div style={{ padding: 14, display: 'grid', gap: 8 }}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'space-between' }}>
          {kind ? <EntitlementBadge kind={kind} /> : <span />}
          {moderationBlocked ? <span style={{ fontSize: 11, color: '#fca5a5' }}>รอตรวจสอบ</span> : null}
        </div>
        <h3 style={{ margin: 0, fontSize: 16, lineHeight: 1.35 }}>{title}</h3>
        {subtitle ? <p style={{ margin: 0, fontSize: 13, opacity: 0.8 }}>{subtitle}</p> : null}
        {priceLabel ? <p style={{ margin: 0, fontWeight: 700 }}>{priceLabel}</p> : null}
        {footer}
      </div>
    </article>
  );
  if (href && !moderationBlocked) {
    return <a href={href} style={{ textDecoration: 'none', color: 'inherit', display: 'block' }}>{body}</a>;
  }
  return body;
}
