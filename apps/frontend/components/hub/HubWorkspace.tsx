// SSOT screenshot/1_hub/hub.md + design.md §6 A1. Canonical: components/hub/HubWorkspace.tsx
// - One component tree for Web App and LINE Mini App: the shell badge follows
//   the capability contract, layout follows CSS breakpoints only.
// - State machine: LIFF_INIT -> IDLE -> LOADING -> SUCCESS | ERROR (panel),
//   while the hub itself stays interactive.
// - Filtering (search + section pills + sidebar) is local client state.
'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useCapability } from '../../platform/application/use-capability';
import { HUB_LINK_COUNT, HUB_SECTIONS, type HubSection } from './hub-sections';
import { HubBottomNav, HubSidebar, HubTopBar } from './HubChrome';
import { HubCard } from './HubCard';
import { HubInsightPanel } from './HubInsightPanel';
import { useHubPanel } from './use-hub-panel';
import styles from './hub.module.css';

function matches(section: HubSection, query: string): HubSection | null {
  const needle = query.trim().toLowerCase();
  if (!needle) return section;
  const links = section.links.filter(
    (link) =>
      link.label.toLowerCase().includes(needle) ||
      link.path.toLowerCase().includes(needle) ||
      section.title.toLowerCase().includes(needle) ||
      section.subtitle.toLowerCase().includes(needle),
  );
  return links.length > 0 ? { ...section, links } : null;
}

export function HubWorkspace() {
  const platform = useCapability('platform');
  const panel = useHubPanel(platform);
  const [query, setQuery] = useState('');
  const [activeId, setActiveId] = useState('all');
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [drawerOpen, setDrawerOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  // `/` or ⌘/Ctrl+K focuses search; Escape clears an active query.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      const target = event.target as HTMLElement | null;
      const typing =
        !!target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if ((event.key === '/' && !typing) || ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k')) {
        event.preventDefault();
        searchRef.current?.focus();
      }
      if (event.key === 'Escape' && document.activeElement === searchRef.current) {
        setQuery('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const visibleSections = useMemo(() => {
    const scoped = activeId === 'all' ? HUB_SECTIONS : HUB_SECTIONS.filter((section) => section.id === activeId);
    return scoped.map((section) => matches(section, query)).filter((section): section is HubSection => section !== null);
  }, [activeId, query]);

  const visibleLinks = visibleSections.reduce((sum, section) => sum + section.links.length, 0);
  const isSearching = query.trim().length > 0;
  const liffUrl = process.env.NEXT_PUBLIC_LIFF_URL_BASE || '/auth';
  const shellLabel =
    platform === 'LINE_LIFF' ? 'LINE Mini App Shell' : platform === 'WEB' ? 'Web Workspace' : 'Detecting shell…';

  const closeDrawer = (): void => setDrawerOpen(false);
  const selectSection = (id: string): void => {
    setActiveId(id);
    setDrawerOpen(false);
  };
  const focusSearch = (): void => {
    searchRef.current?.focus();
  };

  return (
    <div className={styles.hub} data-state={panel.state} data-platform={platform ?? 'UNKNOWN'}>
      <a className={styles.skipLink} href="#hub-main">
        ข้ามไปยังเนื้อหาหลัก
      </a>
      <div className={styles.shell}>
        <HubSidebar
          sections={HUB_SECTIONS}
          activeId={activeId}
          onSelect={selectSection}
          open={drawerOpen}
          onClose={closeDrawer}
        />
        <HubTopBar
          query={query}
          onQueryChange={setQuery}
          searchRef={searchRef}
          platform={platform}
          liffUrl={liffUrl}
          onOpenMenu={() => setDrawerOpen(true)}
        />

        <div className={styles.body}>
          <main className={styles.main} id="hub-main">
            <section className={styles.hero} aria-labelledby="hub-title">
              <div className={styles.heroText}>
                <span className={styles.heroBadge}>
                  <span className={styles.activeDot} aria-hidden="true" />
                  {shellLabel}
                </span>
                <h1 id="hub-title" className={styles.heroTitle}>
                  ยินดีต้อนรับสู่ <span>Sovereign Apex Hub</span>
                </h1>
                <p className={styles.heroSubtitle}>
                  ศูนย์รวมทุกเส้นทางของระบบ E-Commerce, E-Book, E-Learning และ Social Commerce
                  ในหน้าจอเดียว ใช้งานได้ทั้ง Web App และ LINE Mini App
                </p>
              </div>
              <dl className={styles.heroStats}>
                <div>
                  <dt>หมวด</dt>
                  <dd>{HUB_SECTIONS.length}</dd>
                </div>
                <div>
                  <dt>ลิงก์</dt>
                  <dd>{HUB_LINK_COUNT}</dd>
                </div>
                <div>
                  <dt>UI states</dt>
                  <dd>5</dd>
                </div>
              </dl>
              <span className={styles.heroGlow} aria-hidden="true" />
            </section>

            <div className={styles.pills} role="group" aria-label="กรองหมวดอย่างรวดเร็ว">
              <button type="button" data-active={activeId === 'all'} onClick={() => selectSection('all')}>
                ทั้งหมด
              </button>
              {HUB_SECTIONS.map((section) => (
                <button
                  key={section.id}
                  type="button"
                  data-active={activeId === section.id}
                  onClick={() => selectSection(section.id)}
                >
                  {section.shortTitle}
                </button>
              ))}
            </div>

            <div className={styles.resultsBar} role="status" aria-live="polite">
              <span>
                {isSearching ? `ผลการค้นหา "${query.trim()}"` : activeId === 'all' ? 'ทุกหมวด' : 'หมวดที่เลือก'}
              </span>
              <span className={styles.resultsCount}>{visibleLinks} ลิงก์</span>
            </div>

            {visibleSections.length === 0 ? (
              <div className={styles.emptyState}>
                <p className={styles.emptyTitle}>ไม่พบเมนูที่ตรงกับเงื่อนไข</p>
                <p className={styles.emptyText}>ลองล้างตัวกรองหรือค้นหาด้วยคำอื่น</p>
                <button
                  type="button"
                  className={styles.retryButton}
                  onClick={() => {
                    setQuery('');
                    setActiveId('all');
                  }}
                >
                  ล้างตัวกรอง
                </button>
              </div>
            ) : (
              <div className={styles.cards}>
                {visibleSections.map((section) => (
                  <HubCard
                    key={section.id}
                    section={section}
                    expanded={!!expanded[section.id]}
                    forceExpanded={isSearching}
                    onToggle={() =>
                      setExpanded((prev) => ({ ...prev, [section.id]: !prev[section.id] }))
                    }
                  />
                ))}
              </div>
            )}
          </main>

          <HubInsightPanel
            state={panel.state}
            compliance={panel.compliance}
            banks={panel.banks}
            error={panel.error}
            onRetry={panel.retry}
          />
        </div>
      </div>

      <HubBottomNav
        onSearch={focusSearch}
        onOpenMenu={() => setDrawerOpen(true)}
        activeId={activeId}
        onSelect={selectSection}
      />

      {drawerOpen && <button type="button" className={styles.scrim} aria-label="ปิดเมนู" onClick={closeDrawer} />}
    </div>
  );
}

export default HubWorkspace;
