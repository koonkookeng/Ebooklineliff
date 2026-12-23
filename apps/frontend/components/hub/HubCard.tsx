// SSOT screenshot/1_hub/hub.md § 8 category cards. Canonical: components/hub/HubCard.tsx
// - Header (icon/title/EN subtitle/Active), three honest stats (links,
//   dynamic, status) and up to three quick route chips; expanding shows all.
// - Dynamic routes render as parameter chips, never as dead anchors.
'use client';

import type { HubSection } from './hub-sections';
import styles from './hub.module.css';

export interface HubCardProps {
  section: HubSection;
  expanded: boolean;
  onToggle: () => void;
  /** A search query forces the full list so matches are never hidden. */
  forceExpanded: boolean;
}

export function HubCard({ section, expanded, onToggle, forceExpanded }: HubCardProps) {
  const showAll = expanded || forceExpanded;
  const visible = showAll ? section.links : section.links.slice(0, 3);
  const dynamicCount = section.links.filter((link) => !link.href).length;

  return (
    <article className={styles.card} data-tone={section.tone} id={`hub-${section.id}`}>
      <header className={styles.cardHead}>
        <span className={styles.cardIcon} aria-hidden="true">
          <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
            <path d={section.icon} />
          </svg>
        </span>
        <div className={styles.cardTitleWrap}>
          <h2 className={styles.cardTitle}>{section.title}</h2>
          <p className={styles.cardSubtitle}>{section.subtitle}</p>
        </div>
        <span className={styles.activeBadge}>
          <span className={styles.activeDot} aria-hidden="true" />
          Active
        </span>
      </header>

      <dl className={styles.stats}>
        <div>
          <dt>ลิงก์</dt>
          <dd>{section.links.length}</dd>
        </div>
        <div>
          <dt>ไดนามิก</dt>
          <dd>{dynamicCount}</dd>
        </div>
        <div>
          <dt>สถานะ</dt>
          <dd className={styles.statOk}>Active</dd>
        </div>
      </dl>

      <ul className={styles.chips}>
        {visible.map((link) => (
          <li key={link.path}>
            {link.href ? (
              <a className={styles.chip} href={link.href}>
                {link.label}
              </a>
            ) : (
              <span className={styles.chipParam} title="ต้องระบุพารามิเตอร์เมื่อเปิดใช้งาน">
                {link.path}
              </span>
            )}
          </li>
        ))}
      </ul>

      {section.links.length > 3 && !forceExpanded && (
        <button type="button" className={styles.cardToggle} onClick={onToggle} aria-expanded={expanded}>
          {expanded ? 'ย่อรายการ' : `ดูทั้งหมด ${section.links.length} ลิงก์`}
        </button>
      )}
    </article>
  );
}

export default HubCard;
