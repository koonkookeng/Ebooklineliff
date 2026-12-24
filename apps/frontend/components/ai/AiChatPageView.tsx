'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { useAiCompanion } from '../../hooks/useAiCompanion';
import styles from './ai-chat-page.module.css';

const QUICK_PROMPTS = [
  'สรุปเนื้อหาหน้านี้ใน 3 ประโยค',
  'มีศัพท์หรือแนวคิดสำคัญอะไรบ้าง',
  'ออกควิซ 3 ข้อจากบทนี้',
] as const;

function statusLabel(status: string): string {
  switch (status) {
    case 'LIFF_INIT':
      return 'กำลังเตรียมบริบท';
    case 'LOADING':
      return 'กำลังประมวลผล';
    case 'ERROR':
      return 'เกิดข้อผิดพลาด';
    case 'SUCCESS':
      return 'พร้อมใช้งาน';
    default:
      return 'พร้อมรับคำถาม';
  }
}

function statusBadgeClass(status: string): string {
  if (status === 'ERROR') return `${styles.badge} ${styles.badgeDanger}`;
  if (status === 'LOADING') return `${styles.badge} ${styles.badgeGold}`;
  if (status === 'SUCCESS' || status === 'IDLE') return `${styles.badge} ${styles.badgeEmerald}`;
  return styles.badge;
}

function metaDotClass(status: string): string {
  if (status === 'ERROR') return `${styles.metaDot} ${styles.metaDotError}`;
  if (status === 'LOADING' || status === 'LIFF_INIT') return `${styles.metaDot} ${styles.metaDotLoading}`;
  return styles.metaDot;
}

export default function AiChatPageView() {
  const params = useParams<{ productId: string }>();
  const search = useSearchParams();
  const productId = params?.productId ?? '';
  const pageParam = search.get('page');
  const page = pageParam ? Number(pageParam) : undefined;
  const currentPage = Number.isFinite(page) ? page : undefined;

  const { status, error, messages, citations, warmed, ask, retry } = useAiCompanion(productId, currentPage);
  const [draft, setDraft] = useState('');

  useEffect(() => {
    warmed();
  }, [warmed]);

  async function submit(text: string) {
    const value = text.trim();
    if (!value || status === 'LOADING' || status === 'LIFF_INIT') return;
    setDraft('');
    await ask(value);
  }

  const backToReaderHref = `/reader/${productId}${currentPage ? `?page=${currentPage}` : ''}`;
  const hasMessages = messages.length > 0;
  const isLiffInit = status === 'LIFF_INIT';
  const isLoading = status === 'LOADING';
  const isError = status === 'ERROR';
  const citationText = citations
    .map((c) => (c.pageNumber != null ? `หน้า ${c.pageNumber}` : c.timestampSec != null ? `${c.timestampSec} วินาที` : ''))
    .filter(Boolean)
    .join(', ');

  return (
    <main className={styles.page} data-ui-state={status} data-testid="ai-chat-page">
      <div className={styles.shell}>
        <div className={styles.topBar}>
          <div>
            <nav className={styles.breadcrumb} aria-label="เส้นทางนำทาง">
              <Link href="/library">คลังของฉัน</Link>
              <span className={styles.breadcrumbSep} aria-hidden="true">/</span>
              <Link href={backToReaderHref}>Reader</Link>
              <span className={styles.breadcrumbSep} aria-hidden="true">/</span>
              <span aria-current="page">AI ผู้ช่วย</span>
            </nav>
            <div className={styles.titleRow}>
              <div className={styles.crest} aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 2a4 4 0 0 0-4 4v2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-2V6a4 4 0 0 0-4-4Z" />
                  <path d="M9 14h.01M15 14h.01M9 18h6" />
                </svg>
              </div>
              <div>
                <p className={styles.kicker}>Sovereign Learning Companion</p>
                <h1 className={styles.title}>AI ผู้ช่วยเรียนรู้</h1>
                <p className={styles.subtitle}>
                  ถามคำถามจากเนื้อหาที่คุณกำลังอ่านหรือเรียน ระบบจะตอบตามบริบทของสินค้า
                  {currentPage ? ` (หน้า ${currentPage})` : ''} โดยใช้ข้อมูลที่คุณมีสิทธิ์เข้าถึงเท่านั้น
                </p>
              </div>
            </div>
          </div>
          <div className={styles.topActions}>
            <span className={statusBadgeClass(status)} data-ai-status={status}>
              {statusLabel(status)}
            </span>
            <Link className={`${styles.btn} ${styles.btnGhost}`} href={backToReaderHref}>
              กลับไปอ่าน
            </Link>
          </div>
        </div>

        <div className={styles.grid}>
          <section className={`${styles.panel} ${styles.chatPanel}`} aria-label="พื้นที่สนทนากับ AI">
            <div className={styles.panelHeader}>
              <div>
                <h2 className={styles.panelTitle}>แชทกับ AI Companion</h2>
                <p className={styles.panelSub}>คำตอบเป็นผู้ช่วยการเรียนรู้ ไม่ใช่คำแนะนำทางกฎหมาย การเงิน หรือการแพทย์</p>
              </div>
              <span className={`${styles.badge} ${styles.badgeEmerald}`}>CONTEXT AWARE</span>
            </div>

            <div className={styles.chatMetaRow} data-ai-context="true">
              <span className={metaDotClass(status)} aria-hidden="true" />
              <span className={styles.metaText}>
                {isLiffInit ? 'กำลังเชื่อมบริบทการเรียนรู้…' : isLoading ? 'AI กำลังค้นหาบริบทและเรียบเรียงคำตอบ…' : isError ? 'ไม่สามารถตอบได้ในตอนนี้' : 'พร้อมตอบจากบริบทที่กำลังเปิดอยู่'}
              </span>
              <span className={styles.metaSpacer} />
              <span className={styles.metaMono}>{productId || '—'}{currentPage ? ` · p.${currentPage}` : ''}</span>
            </div>

            <div className={styles.messages} data-ai-history="true" aria-live="polite" aria-busy={isLoading || isLiffInit}>
              {isLiffInit && !hasMessages ? (
                <div className={styles.skeletonStack} aria-label="กำลังโหลด AI ผู้ช่วย">
                  <div className={`${styles.skeleton} ${styles.skeletonLine} ${styles.skeletonLineShort}`} />
                  <div className={`${styles.skeleton} ${styles.skeletonBubble}`} />
                  <div className={`${styles.skeleton} ${styles.skeletonBubble} ${styles.skeletonBubbleRight}`} />
                  <div className={`${styles.skeleton} ${styles.skeletonBubble}`} />
                </div>
              ) : null}

              {!isLiffInit && !hasMessages && !isError ? (
                <div className={styles.emptyState} data-ai-empty="true">
                  <div className={styles.emptyIcon} aria-hidden="true">
                    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                      <path d="m9 10 2 2 4-4" />
                    </svg>
                  </div>
                  <p className={styles.emptyTitle}>เริ่มถามจากสิ่งที่กำลังเรียนอยู่</p>
                  <p className={styles.emptyText}>
                    เลือกคำถามด่วนด้านล่าง หรือพิมพ์คำถามของคุณเอง AI จะพยายามตอบโดยอิงจากเนื้อหาที่คุณมีสิทธิ์อ่าน
                  </p>
                </div>
              ) : null}

              {messages.map((m, i) => {
                const isUser = m.sender === 'USER';
                const isLast = i === messages.length - 1;
                const text = m.text || (isLoading && isLast && !isUser ? 'กำลังประมวลผล...' : '');
                return (
                  <div
                    key={`${m.sender}-${i}`}
                    className={`${styles.messageRow} ${isUser ? styles.messageRowUser : styles.messageRowAi}`}
                    data-ai-message={m.sender.toLowerCase()}
                  >
                    <div className={`${styles.bubble} ${isUser ? styles.bubbleUser : styles.bubbleAi}`}>
                      <span className={`${styles.bubbleLabel} ${isUser ? styles.bubbleLabelUser : styles.bubbleLabelAi}`}>
                        {isUser ? 'คุณ' : 'AI ผู้ช่วย'}
                      </span>
                      <p className={styles.bubbleText}>{text}</p>
                    </div>
                  </div>
                );
              })}

              {isLoading && messages.length === 0 ? (
                <div className={styles.loadingRow} role="status" aria-live="polite">
                  <span className={styles.spinner} aria-hidden="true" />
                  <span>กำลังค้นหา Vector RAG และเรียบเรียงคำตอบ…</span>
                </div>
              ) : null}
            </div>

            {isError ? (
              <div className={styles.errorBox} role="alert" data-ai-error="true">
                <p className={styles.errorTitle}>AI ไม่สามารถตอบคำถามนี้ได้ในขณะนี้</p>
                <p className={styles.errorText}>{error ?? 'ระบบตอบกลับล้มเหลวชั่วคราว กรุณาลองใหม่อีกครั้ง'}</p>
                <div className={styles.errorActions}>
                  <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={retry} data-ai-retry="true">
                    ลองใหม่
                  </button>
                  <Link className={`${styles.btn} ${styles.btnGhost}`} href="/support">
                    ติดต่อช่วยเหลือ
                  </Link>
                </div>
              </div>
            ) : null}

            {citationText ? (
              <p className={styles.citations} data-ai-citations="true">
                <span className={styles.citationsLabel}>อ้างอิง:</span>
                {citationText}
              </p>
            ) : null}

            <div className={styles.composer} data-ai-composer="true">
              <div className={styles.prompts} aria-label="คำถามแนะนำ">
                {QUICK_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    className={styles.promptChip}
                    onClick={() => void submit(prompt)}
                    disabled={isLoading || isLiffInit}
                    data-ai-quick-prompt="true"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
              <div className={styles.inputRow}>
                <label className={styles.srOnly} htmlFor="ai-chat-input">ถาม AI เกี่ยวกับเนื้อหานี้</label>
                <input
                  id="ai-chat-input"
                  className={styles.input}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void submit(draft);
                    }
                  }}
                  placeholder="ถาม AI เกี่ยวกับเนื้อหานี้..."
                  maxLength={1000}
                  aria-label="ถาม AI เกี่ยวกับเนื้อหานี้"
                  data-ai-input="true"
                  disabled={isLiffInit}
                />
                <button
                  type="button"
                  className={`${styles.btn} ${styles.btnPrimary} ${styles.sendBtn}`}
                  onClick={() => void submit(draft)}
                  disabled={isLoading || isLiffInit || !draft.trim()}
                  aria-label="ส่งคำถาม"
                  data-ai-send="true"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M22 2 11 13" />
                    <path d="m22 2-7 20-4-9-9-4Z" />
                  </svg>
                </button>
              </div>
              <p className={styles.composerHint}>
                กด Enter เพื่อส่งคำถาม • AI ตอบจากบริบทที่ระบบอนุญาต และอาจมีข้อจำกัดจากข้อมูลที่มีอยู่
              </p>
            </div>
          </section>

          <div className={styles.stack}>
            <aside className={styles.panel} aria-label="บริบทการเรียนรู้">
              <div className={styles.panelHeader}>
                <div>
                  <h2 className={styles.panelTitle}>บริบทการเรียน</h2>
                  <p className={styles.panelSub}>ข้อมูลที่ใช้ประกอบการตอบคำถาม</p>
                </div>
              </div>
              <div className={styles.panelPad}>
                <div className={styles.infoList}>
                  <div className={styles.infoRow}>
                    <span className={styles.infoLabel}>สินค้า</span>
                    <span className={`${styles.infoValue} ${styles.infoMono}`}>{productId || '—'}</span>
                  </div>
                  <div className={styles.infoRow}>
                    <span className={styles.infoLabel}>ตำแหน่ง</span>
                    <span className={styles.infoValue}>{currentPage ? `หน้า ${currentPage}` : 'ไม่ระบุหน้า'}</span>
                  </div>
                  <div className={styles.infoRow}>
                    <span className={styles.infoLabel}>สถานะ AI</span>
                    <span className={styles.infoValue}>{statusLabel(status)}</span>
                  </div>
                </div>
                <div className={styles.note} style={{ marginTop: 14 }}>
                  AI ใช้ข้อมูลเนื้อหาที่อนุญาตตามสิทธิ์ของคุณเท่านั้น และเคารพนโยบายความเป็นส่วนตัว (PDPA) ของแพลตฟอร์ม
                </div>
              </div>
            </aside>

            <section className={styles.panel} aria-label="แนวทางการใช้งาน AI">
              <div className={styles.panelHeader}>
                <div>
                  <h2 className={styles.panelTitle}>วิธีถามให้ได้คำตอบดี</h2>
                  <p className={styles.panelSub}>ตัวอย่างที่ช่วยให้ AI ตอบตรงประเด็น</p>
                </div>
              </div>
              <div className={styles.panelPad}>
                <ul className={styles.tips}>
                  <li>ระบุว่าต้องการ “สรุป”, “อธิบายง่าย”, หรือ “ยกตัวอย่าง”</li>
                  <li>ถามทีละประเด็นเพื่อให้คำตอบชัดเจนและตรวจสอบง่าย</li>
                  <li>ถ้าต้องการอ้างอิง ให้ระบุหน้าหรือช่วงเวลาที่กำลังเรียน</li>
                </ul>
                <div className={`${styles.note} ${styles.noteGold}`} style={{ marginTop: 14 }}>
                  คำตอบจาก AI อาจไม่ครบถ้วนสมบูรณ์เสมอ ควรตรวจสอบกับเนื้อหาต้นฉบับก่อนนำไปใช้ตัดสินใจ
                </div>
              </div>
            </section>

            <nav className={styles.panel} aria-label="ทางลัด">
              <div className={styles.panelPad}>
                <p className={styles.panelTitle} style={{ marginBottom: 10 }}>ทางลัด</p>
                <div className={styles.linkRow}>
                  <Link className={styles.navLink} href={backToReaderHref}>Reader</Link>
                  <Link className={styles.navLink} href="/library">คลังของฉัน</Link>
                  <Link className={styles.navLink} href="/orders">คำสั่งซื้อ</Link>
                  <Link className={styles.navLink} href="/support">ช่วยเหลือ</Link>
                </div>
              </div>
            </nav>
          </div>
        </div>
      </div>
    </main>
  );
}
