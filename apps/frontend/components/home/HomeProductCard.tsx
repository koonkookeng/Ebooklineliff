// SSOT screenshot/0_home/home.md — commerce product card (E-Book / Course / Bundle).
// Canonical: apps/frontend/components/home/HomeProductCard.tsx
// - Displays server-computed netPrice/discountPercent only (no client price math).
'use client';

import Link from 'next/link';
import type { ProductCard } from '@repo/shared';
import { HomeIcon } from './HomeIcons';
import { buyLabel, formatMoney, previewLabel, productMetaLine, productTypeLabel } from './home-utils';
import styles from './home-storefront.module.css';

export interface HomeProductCardProps {
  product: ProductCard;
  currency: string;
  locale: string;
  onAdd: (product: ProductCard) => void;
  busy: boolean;
}

export function HomeProductCard({ product, currency, locale, onAdd, busy }: HomeProductCardProps) {
  const isCourse = product.productType === 'ELEARNING_COURSE' || product.productType === 'LIVE_CLASS';
  const netPrice = product.netPrice ?? product.price;
  const hasDiscount = product.discountPercent > 0;
  const meta = productMetaLine(product);

  return (
    <article
      className={styles.productCard}
      data-type={isCourse ? 'course' : 'ebook'}
      aria-label={product.title}
    >
      <Link
        href={`/pdp/${product.slug}`}
        className={styles.cardMedia}
        data-type={isCourse ? 'course' : 'ebook'}
        aria-label={`ดูรายละเอียด ${product.title}`}
      >
        <img
          src={product.coverImageUrl}
          alt={product.title}
          loading="lazy"
          className={styles.cardImage}
        />
        <span className={styles.cardBadges}>
          <span className={styles.typeBadge}>{productTypeLabel(product.productType)}</span>
          <span className={styles.offerBadge} data-offer={product.offerBadge}>
            {product.offerBadge}
          </span>
          {product.isNew ? <span className={styles.newBadge}>NEW</span> : null}
          {hasDiscount ? <span className={styles.discountBadge}>-{product.discountPercent}%</span> : null}
        </span>
      </Link>

      <div className={styles.cardBody}>
        <Link href={`/pdp/${product.slug}`} className={styles.cardTitleLink}>
          <h3 className={styles.cardTitle}>{product.title}</h3>
        </Link>
        <p className={styles.cardAuthor}>
          {isCourse ? 'ผู้สอน' : 'ผู้เขียน'}: {product.authorName ?? product.offerLabel}
        </p>
        <div className={styles.cardMetaRow}>
          <span className={styles.rating} aria-label={`คะแนน ${product.rating.toFixed(1)} จาก 5`}>
            <HomeIcon name="star" size={13} />
            {product.rating.toFixed(1)}
          </span>
          {product.soldCount > 0 ? (
            <span className={styles.soldCount}>{product.soldCount.toLocaleString('th-TH')} ขายแล้ว</span>
          ) : null}
        </div>
        {meta ? <p className={styles.cardMetaLine}>{meta}</p> : null}
        <div className={styles.priceRow}>
          <span className={styles.price}>{formatMoney(netPrice, currency, locale)}</span>
          {hasDiscount ? (
            <span className={styles.priceOld}>{formatMoney(product.price, currency, locale)}</span>
          ) : null}
        </div>
        <div className={styles.cardActions}>
          <Link
            href={`/preview/${product.id}`}
            className={styles.previewBtn}
            aria-label={`${previewLabel(product)} ${product.title}`}
          >
            {previewLabel(product)}
          </Link>
          <button
            type="button"
            className={styles.buyBtn}
            onClick={() => onAdd(product)}
            disabled={busy}
            aria-label={`${buyLabel(product)} ${product.title}`}
          >
            {busy ? 'กำลังเพิ่ม...' : buyLabel(product)}
          </button>
        </div>
      </div>
    </article>
  );
}

export default HomeProductCard;
