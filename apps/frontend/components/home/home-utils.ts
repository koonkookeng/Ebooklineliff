// SSOT screenshot/0_home/home.md — presentation helpers (no price math here).
// Canonical: apps/frontend/components/home/home-utils.ts
import type { ProductCard } from '@repo/shared';
import type { HomeIconName } from './HomeIcons';

export function formatMoney(amount: number, currency: string, locale: string): string {
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString('th-TH')}`;
  }
}

export function productTypeLabel(type: string): string {
  const labels: Record<string, string> = {
    PHYSICAL_BOOK: 'หนังสือ',
    EBOOK: 'E-Book',
    ELEARNING_COURSE: 'คอร์สออนไลน์',
    LIVE_CLASS: 'คลาสสด',
    HYBRID_BUNDLE: 'ชุดสุดคุ้ม',
  };
  return labels[type] ?? type;
}

export function previewLabel(product: Pick<ProductCard, 'productType'>): string {
  if (product.productType === 'ELEARNING_COURSE' || product.productType === 'LIVE_CLASS') {
    return 'ดูตัวอย่าง';
  }
  return 'ทดลองอ่าน';
}

export function buyLabel(product: Pick<ProductCard, 'productType'>): string {
  if (product.productType === 'ELEARNING_COURSE' || product.productType === 'LIVE_CLASS') {
    return 'ลงทะเบียนเรียน';
  }
  if (product.productType === 'HYBRID_BUNDLE') return 'ซื้อชุดนี้';
  return 'ซื้อทันที';
}

export function productMetaLine(product: ProductCard): string {
  if (product.productType === 'ELEARNING_COURSE' || product.productType === 'LIVE_CLASS') {
    const parts: string[] = [];
    if (typeof product.totalLessons === 'number' && product.totalLessons > 0) {
      parts.push(`${product.totalLessons} บทเรียน`);
    }
    if (typeof product.totalHours === 'number' && product.totalHours > 0) {
      parts.push(`${product.totalHours} ชม.`);
    }
    return parts.join(' · ');
  }
  if (product.productType === 'EBOOK') {
    const parts: string[] = [];
    if (typeof product.totalPages === 'number' && product.totalPages > 0) {
      parts.push(`${product.totalPages} หน้า`);
    }
    if (typeof product.previewPages === 'number' && product.previewPages > 0) {
      parts.push(`ทดลองอ่าน ${product.previewPages} หน้า`);
    }
    return parts.join(' · ');
  }
  return '';
}

export function sectionIconName(icon: string): HomeIconName {
  const allowed: HomeIconName[] = [
    'ebook',
    'course',
    'bundle',
    'code',
    'briefcase',
    'mind',
    'spark',
    'gift',
    'book',
  ];
  return (allowed as string[]).includes(icon) ? (icon as HomeIconName) : 'book';
}

export function initialsFor(name: string | undefined | null): string {
  const trimmed = (name ?? '').trim();
  if (!trimmed) return 'AP';
  const parts = trimmed.split(/\s+/).slice(0, 2);
  return parts.map((part) => part.slice(0, 1).toUpperCase()).join('');
}
