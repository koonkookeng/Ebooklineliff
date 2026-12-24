'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useSocialNotes } from '../../hooks/useSocialNotes';
import { socialApi, type PageNote } from '../../lib/social/social-client';
import styles from './social-reading.module.css';

interface LiffGlobal {
  isApiAvailable(api: string): boolean;
  shareTargetPicker(messages: unknown[]): Promise<{ status: string } | null>;
}

function liffGlobal(): LiffGlobal | null {
  if (typeof window === 'undefined') return null;
  return (window as Window & { liff?: LiffGlobal }).liff ?? null;
}

const VISIBILITIES = ['PRIVATE', 'STUDY_GROUP', 'PUBLIC'] as const;
type Visibility = (typeof VISIBILITIES)[number];

const VISIBILITY_LABELS: Record<Visibility, string> = {
  PRIVATE: 'ส่วนตัว (PRIVATE)',
  STUDY_GROUP: 'กลุ่มเรียน (STUDY_GROUP)',
  PUBLIC: 'สาธารณะ (PUBLIC)',
};

const STATUS_LABELS: Record<string, string> = {
  LIFF_INIT: 'กำลังเตรียม LIFF...',
  LOADING: 'กำลังโหลดโน้ต...',
  SUCCESS: 'โหลดโน้ตสำเร็จ',
  IDLE: 'พร้อมแล้ว — ยังไม่มีโน้ตบนหน้านี้',
  ERROR: 'เกิดปัญหาในการโหลดโน้ต',
};

function formatPosition(note: PageNote): string {
  return `x ${Math.round(note.positionX)}% · y ${Math.round(note.positionY)}%`;
}

function initial(name: string): string {
  const t = name.trim();
  return t ? t.slice(0, 1).toUpperCase() : '?';
}

function SocialReadingInner({ productId }: { productId: string }) {
  const search = useSearchParams();
  const ebookId = search.get('ebookId') ?? productId;
  const pageNumber = Number(search.get('page')) || 1;
  const { status, error, notes, reload } = useSocialNotes(ebookId, pageNumber);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [content, setContent] = useState('');
  const [visibility, setVisibility] = useState<Visibility>('PUBLIC');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const loading = status === 'LIFF_INIT' || status === 'LOADING';
  const selected = notes.find((n) => n.id === selectedId) ?? null;

  async function create() {
    if (busy || !content.trim()) return;
    setBusy(true);
    setMsg(null);
    try {
      const r = await socialApi().create({
        ebookId,
        pageNumber,
        positionX: 50,
        positionY: 50,
        content: content.trim(),
        visibility,
        noteType: 'MARGIN_TEXT',
      });
      void r.noteId;
      setContent('');
      reload();
      const liff = liffGlobal();
      if (liff?.isApiAvailable('shareTargetPicker')) {
        await liff.shareTargetPicker([JSON.parse(r.flexMessageJson) as unknown]).catch(() => undefined);
        setMsg('สร้างโน้ตและแชร์ให้เพื่อนแล้ว');
      } else {
        setMsg('สร้างโน้ตเรียบร้อยแล้ว');
      }
    } catch (e) {
      setMsg(`ERROR: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  async function like(note: PageNote) {
    try {
      await socialApi().like({ noteId: note.id, ebookId, pageNumber });
      reload();
    } catch {
      /* like failure is non-fatal */
    }
  }

  return (
    <main className={styles.page} data-ui-state={status}>
      <div className={styles.shell}>
        <div className={styles.topBar}>
          <div>
            <nav className={styles.breadcrumb} aria-label="เส้นทางนำทาง">
              <Link href="/library">คลังของฉัน</Link>
              <span className={styles.breadcrumbSep} aria-hidden="true">/</span>
              <Link href={`/reader/${productId}?page=${pageNumber}`}>Reader</Link>
              <span className={styles.breadcrumbSep} aria-hidden="true">/</span>
              <span aria-current="page">Social Reading</span>
            </nav>
            <div className={styles.titleRow}>
              <div className={styles.crest} aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                  <path d="M8 9h8" />
                  <path d="M8 13h5" />
                </svg>
              </div>
              <div>
                <h1 className={styles.title}>Social Reading</h1>
                <p className={styles.subtitle}>
                  แชร์โน้ตและไฮไลต์กับเพื่อนนักอ่านบนหน้าที่ {pageNumber} — แลกเปลี่ยนความรู้แบบเคารพชุมชนและ PDPA
                </p>
              </div>
            </div>
          </div>
          <div className={styles.topActions}>
            <span className={`${styles.badge} ${styles.badgeEmerald}`}>หน้า {pageNumber}</span>
            <span className={`${styles.badge} ${styles.badgeGold}`}>{notes.length} โน้ต</span>
            <Link className={`${styles.btn} ${styles.btnGhost} ${styles.btnSm}`} href={`/reader/${productId}?page=${pageNumber}`}>
              กลับไปอ่าน
            </Link>
          </div>
        </div>

        <div className={styles.statusBar} aria-live="polite">
          <span className={styles.statusDot} data-state={status} aria-hidden="true" />
          <span className={styles.statusText}>สถานะ: {STATUS_LABELS[status] ?? status}</span>
        </div>

        <div className={styles.contentGrid}>
          <div className={styles.stack}>
            <section className={styles.panel} aria-labelledby="community-notes-title">
              <div className={styles.panelHeader}>
                <div>
                  <h2 id="community-notes-title" className={styles.panelTitle}>โน้ตจากชุมชน</h2>
                  <p className={styles.panelSub}>เลือกโน้ตเพื่อดูรายละเอียด กดถูกใจ หรือแชร์ต่อผ่าน LINE</p>
                </div>
                <button type="button" className={`${styles.btn} ${styles.btnGhost} ${styles.btnSm}`} onClick={() => reload()} aria-label="รีเฟรชโน้ต">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M21 12a9 9 0 1 1-2.64-6.36" />
                    <path d="M21 3v6h-6" />
                  </svg>
                  รีเฟรช
                </button>
              </div>
              <div className={styles.panelPad}>
                {status === 'ERROR' && error && (
                  <div className={styles.errorBanner} role="alert">
                    <p className={styles.errorTitle}>ไม่สามารถโหลดโน้ตล่าสุดได้</p>
                    <p>{error}</p>
                  </div>
                )}

                {loading && (
                  <div className={styles.skeletonList} aria-busy="true" aria-label="กำลังโหลดโน้ต">
                    <div className={styles.skeletonLine + ' ' + styles.skeleton} />
                    <div className={styles.skeletonCard + ' ' + styles.skeleton} />
                    <div className={styles.skeletonCard + ' ' + styles.skeleton} />
                    <div className={styles.skeletonCard + ' ' + styles.skeleton} />
                  </div>
                )}

                {!loading && status === 'IDLE' && notes.length === 0 && (
                  <div className={styles.stateBox} data-state="IDLE">
                    <div className={`${styles.stateIcon} ${styles.stateIconIdle}`} aria-hidden="true">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                      </svg>
                    </div>
                    <p className={styles.stateTitle}>ยังไม่มีโน้ตบนหน้านี้</p>
                    <p className={styles.stateText}>เป็นคนแรกที่เพิ่มมุมมอง คำถาม หรือไฮไลต์สำคัญให้เพื่อนนักอ่านได้เลย</p>
                  </div>
                )}

                {!loading && status === 'ERROR' && notes.length === 0 && (
                  <div className={styles.stateBox} data-state="ERROR">
                    <div className={`${styles.stateIcon} ${styles.stateIconError}`} aria-hidden="true">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="9" />
                        <path d="M12 7v5l3 3" />
                      </svg>
                    </div>
                    <p className={styles.stateTitle}>โหลดโน้ตไม่สำเร็จ</p>
                    <p className={styles.stateText}>ตรวจสอบการเชื่อมต่อแล้วลองอีกครั้ง โน้ตที่แคชไว้จะแสดงอัตโนมัติเมื่อมี</p>
                    <div style={{ marginTop: 14 }}>
                      <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => reload()}>ลองอีกครั้ง</button>
                    </div>
                  </div>
                )}

                {!loading && notes.length > 0 && (
                  <ul className={styles.noteList} aria-label="รายการโน้ตจากชุมชน">
                    {notes.slice(0, 100).map((n) => {
                      const isSelected = n.id === selectedId;
                      return (
                        <li key={n.id}>
                          <button
                            type="button"
                            className={`${styles.noteCard} ${isSelected ? styles.noteCardSelected : ''}`}
                            onClick={() => setSelectedId(n.id)}
                            aria-pressed={isSelected}
                            aria-label={`เลือกโน้ตของ ${n.userDisplayName}${n.isAuthorNote ? ' ผู้เขียน' : ''}`}
                          >
                            <div className={styles.noteMeta}>
                              <span className={styles.noteAuthor}>
                                <span className={`${styles.authorDot} ${n.isAuthorNote ? styles.authorDotGold : ''}`} aria-hidden="true">
                                  {initial(n.userDisplayName)}
                                </span>
                                <span>{n.userDisplayName}</span>
                                {n.isAuthorNote && <span className={styles.noteBadge}>ผู้เขียน</span>}
                              </span>
                              <span className={styles.notePos}>{formatPosition(n)}</span>
                            </div>
                            <p className={styles.noteBody}>{n.content}</p>
                            <div className={styles.noteFooter}>
                              <span className={styles.noteHint}>{isSelected ? 'กำลังดูโน้ตนี้' : 'แตะเพื่อดูรายละเอียด'}</span>
                              <span className={styles.noteHint} aria-label={`ถูกใจ ${n.likesCount} ครั้ง`}>♥ {n.likesCount}</span>
                            </div>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}

                {!loading && status === 'SUCCESS' && notes.length === 0 && (
                  <p className={styles.emptyInline}>ไม่พบโน้ตที่แสดงได้ในขณะนี้</p>
                )}
              </div>
            </section>

            <div className={styles.infoNote}>
              การแชร์และการมีส่วนร่วม (engagement) ในหน้านี้เป็นไปตามนโยบายชุมชนและ PDPA ข้อมูลส่วนตัวจะแสดงตามสิทธิ์ที่ได้รับอนุญาตเท่านั้น
            </div>
          </div>

          <div className={styles.stack}>
            <section className={styles.panel} aria-labelledby="compose-title">
              <div className={styles.panelHeader}>
                <div>
                  <h2 id="compose-title" className={styles.panelTitle}>เพิ่มโน้ตของคุณ</h2>
                  <p className={styles.panelSub}>บันทึกความคิดหรือคำถามสำหรับหน้านี้ แล้วแชร์ต่อได้</p>
                </div>
              </div>
              <div className={styles.panelPad}>
                <label className={styles.composeLabel} htmlFor="social-note-content">ข้อความโน้ต</label>
                <textarea
                  id="social-note-content"
                  className={styles.textarea}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="เขียนข้อสังเกต คำถาม หรือไอเดียที่อยากแชร์..."
                  maxLength={1000}
                  aria-label="เขียนโน้ต"
                />
                <div className={styles.fieldRow}>
                  <div>
                    <label className={styles.composeLabel} htmlFor="social-note-visibility">การมองเห็น</label>
                    <select
                      id="social-note-visibility"
                      className={styles.select}
                      value={visibility}
                      onChange={(e) => setVisibility(e.target.value as Visibility)}
                      aria-label="ความเป็นส่วนตัว"
                    >
                      {VISIBILITIES.map((v) => (
                        <option key={v} value={v}>{VISIBILITY_LABELS[v]}</option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    className={`${styles.btn} ${styles.btnPrimary}`}
                    onClick={() => void create()}
                    disabled={busy || !content.trim()}
                  >
                    {busy ? 'กำลังบันทึก…' : 'บันทึกโน้ต'}
                  </button>
                </div>
                <p className={styles.helperText}>เมื่อบันทึกแล้ว ระบบจะพยายามเปิดตัวแชร์ LINE (share target picker) หากพร้อมใช้งาน</p>
                {msg && (
                  <p className={`${styles.feedback} ${msg.startsWith('ERROR') ? styles.feedbackErr : styles.feedbackOk}`} role={msg.startsWith('ERROR') ? 'alert' : 'status'}>
                    {msg.startsWith('ERROR: ') ? msg.slice(7) : msg}
                  </p>
                )}
              </div>
            </section>

            <section className={styles.panel} aria-labelledby="note-detail-title">
              <div className={styles.panelHeader}>
                <div>
                  <h2 id="note-detail-title" className={styles.panelTitle}>รายละเอียดโน้ต</h2>
                  <p className={styles.panelSub}>ดูข้อความเต็มและกดถูกใจเพื่อแสดงการมีส่วนร่วม</p>
                </div>
              </div>
              <div className={styles.panelPad}>
                {selected ? (
                  <article className={styles.detailCard} aria-label="โน้ตที่เลือก">
                    <p className={styles.detailLabel}>โน้ตที่เลือก</p>
                    <p className={styles.detailBody}>{selected.content}</p>
                    <p className={styles.detailMeta}>
                      โดย {selected.userDisplayName}{selected.isAuthorNote ? ' (ผู้เขียน)' : ''} · ตำแหน่ง {formatPosition(selected)}
                    </p>
                    <div className={styles.engageRow}>
                      <button
                        type="button"
                        className={styles.likeBtn}
                        onClick={() => void like(selected)}
                        aria-label={`ถูกใจโน้ตของ ${selected.userDisplayName}`}
                      >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M20.8 8.6a4.5 4.5 0 0 0-7.8-3L12 6.6l-1-1a4.5 4.5 0 0 0-7.8 3c0 1.4.6 2.7 1.5 3.6L12 19l7.3-6.8c.9-.9 1.5-2.2 1.5-3.6Z" />
                        </svg>
                        ถูกใจ
                        <span className={styles.likeCount}>{selected.likesCount}</span>
                      </button>
                      <span className={styles.noteHint}>การกดถูกใจคือการมีส่วนร่วม (engagement) กับโน้ตนี้</span>
                    </div>
                  </article>
                ) : (
                  <div className={styles.stateBox}>
                    <div className={styles.stateIcon} aria-hidden="true">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z" />
                        <circle cx="12" cy="12" r="2.7" />
                      </svg>
                    </div>
                    <p className={styles.stateTitle}>ยังไม่ได้เลือกโน้ต</p>
                    <p className={styles.stateText}>เลือกโน้ตจากรายการด้านซ้ายเพื่ออ่านรายละเอียดและกดถูกใจ</p>
                  </div>
                )}
              </div>
            </section>

            <div className={styles.infoNote + ' ' + styles.infoNoteGold}>
              เคล็ดลับ: ใช้โน้ตแบบสาธารณะเพื่อแชร์ความรู้กับชุมชน หรือเลือกแบบส่วนตัวเพื่อเก็บไว้ทบทวนเอง
            </div>
          </div>
        </div>

        <nav className={styles.footerLinks} aria-label="ลิงก์ที่เกี่ยวข้อง">
          <Link className={styles.navLink} href="/library">กลับคลังของฉัน</Link>
          <Link className={styles.navLink} href={`/reader/${productId}?page=${pageNumber}`}>เปิด Reader</Link>
          <Link className={styles.navLink} href={`/orders`}>คำสั่งซื้อของฉัน</Link>
        </nav>
      </div>
    </main>
  );
}

export default function SocialReadingClient({ productId }: { productId: string }) {
  return (
    <Suspense fallback={<main className={styles.page} data-ui-state="LIFF_INIT" aria-busy="true"><div className={styles.shell}><div className={styles.stateBox}><p className={styles.stateTitle}>กำลังเตรียม Social Reading...</p></div></div></main>}>
      <SocialReadingInner productId={productId} />
    </Suspense>
  );
}
