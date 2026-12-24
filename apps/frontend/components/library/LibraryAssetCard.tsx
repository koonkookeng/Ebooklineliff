// SSOT Phase 018 §6 — Library asset card (lazy cover, badge, progress, resume)
// Canonical: apps/frontend/components/library/LibraryAssetCard.tsx
'use client';

import React from 'react';
import Link from 'next/link';
import { resumePath, type DigitalAsset } from '../../lib/library';
import styles from '../learning/learning.module.css';

const TYPE_LABEL: Record<DigitalAsset['assetType'], string> = {
  EBOOK: 'E-Book',
  ELEARNING_COURSE: 'คอร์สเรียน',
  HYBRID_BUNDLE: 'แพ็กเกจชุด',
  LIVE_CLASS: 'Live Class',
};

interface Props {
  asset: DigitalAsset;
  accent?: string;
}

export function LibraryAssetCard({ asset, accent = '#10b981' }: Props) {
  const href = resumePath(asset);
  const resumeLabel =
    asset.assetType === 'EBOOK'
      ? `อ่านต่อหน้า ${asset.lastAccessedPage ?? 1}`
      : asset.assetType === 'ELEARNING_COURSE'
        ? 'เรียนต่อ'
        : 'เปิดดู';
  const done = asset.progressPercentage >= 100;
  return (
    <article className={styles.panel} style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column' }} data-library-card={asset.id}>
      <a href={href} style={{ textDecoration: 'none', color: 'inherit', display: 'block' }}>
        <div style={{ position: 'relative', width: '100%', aspectRatio: '3 / 4', background: '#0b1424' }}>
          <img
            src={asset.coverImageUrl}
            alt={asset.title}
            loading="lazy"
            decoding="async"
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          />
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, rgba(7,13,26,.72), rgba(7,13,26,0) 45%)' }} />
          <div style={{ position: 'absolute', top: 10, left: 10, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <span className={`${styles.badge} ${styles.badgeEmerald}`} style={{ backdropFilter: 'blur(6px)' }}>
              {TYPE_LABEL[asset.assetType]}
            </span>
            {done && <span className={`${styles.badge} ${styles.badgeGold}`}>จบแล้ว</span>}
          </div>
        </div>
      </a>
      <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10, flex: 1 }}>
        <div>
          <h3 style={{ margin: 0, fontSize: 14, fontWeight: 700, lineHeight: 1.45, color: '#e8eef7', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
            {asset.title}
          </h3>
          <div className={styles.dim} style={{ fontSize: 11, marginTop: 4 }}>สิทธิ์ปลดล็อกแล้ว • ซิงก์ความคืบหน้าจากเซิร์ฟเวอร์</div>
        </div>
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#93a7bf', marginBottom: 6 }}>
            <span>ความคืบหน้า</span>
            <span style={{ color: done ? '#fcd97a' : '#6ee7b7', fontWeight: 700 }}>{asset.progressPercentage}%</span>
          </div>
          <div style={{ width: '100%', height: 6, background: 'rgba(148,163,184,.14)', borderRadius: 999, overflow: 'hidden' }}>
            <div style={{ width: `${Math.max(0, Math.min(100, asset.progressPercentage))}%`, height: '100%', borderRadius: 999, background: done ? 'linear-gradient(90deg,#f5c451,#d4a72c)' : `linear-gradient(90deg, ${accent}, #34d399)` }} />
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 'auto' }}>
          <a href={href} className={`${styles.btn} ${styles.btnPrimary} ${styles.btnSm}`} style={{ flex: 1, background: done ? 'linear-gradient(135deg,#f5c451,#d4a72c)' : undefined, color: done ? '#2a1d00' : undefined }}>
            {resumeLabel}
          </a>
          <Link href={`/preview/${asset.productId}`} className={`${styles.btn} ${styles.btnGhost} ${styles.btnSm}`} aria-label={`ดูตัวอย่าง ${asset.title}`}>
            ตัวอย่าง
          </Link>
        </div>
      </div>
    </article>
  );
}

export default LibraryAssetCard;
