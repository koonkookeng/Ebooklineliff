'use client';

// SSOT Phase 169 §2.2 — Split-Screen Grading Annotator (iPad 1024 / Desktop 1440)
// Canonical: apps/frontend/presentation/creator-shell/SplitScreenAnnotator.tsx
// - Left 65% submission canvas (PointerEvent pen/touch/mouse, touch-action:none
//   on the canvas only), right 35% rubric + timestamped comments + submit.
// - PDPA: student identity starts masked; comments are append-only revisions.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { maskName } from '../../domain/creator/creator.types';
import styles from './creator-shell.module.css';

export interface AnnotatorStroke {
  pointerType: string;
  x: number;
  y: number;
}

export interface RubricItem {
  id: string;
  label: string;
  maxScore: number;
}

export interface RevisionComment {
  id: string;
  authorRole: string;
  page: number;
  timestampSec: number;
  text: string;
  createdAt: string;
}

export interface SplitScreenGradingAnnotatorProps {
  submissionId?: string;
  studentName?: string;
  rubric?: readonly RubricItem[];
  initialComments?: readonly RevisionComment[];
  /** Server-authoritative grade returned after submit. */
  onSubmitGrade?: (input: {
    submissionId: string;
    scores: Record<string, number>;
    comment: string;
    strokes: AnnotatorStroke[];
  }) => Promise<{ revisionId: string; traceId?: string }>;
  maskStudent?: boolean;
}

const DEFAULT_RUBRIC: readonly RubricItem[] = [
  { id: 'accuracy', label: 'ความถูกต้องของเนื้อหา', maxScore: 40 },
  { id: 'structure', label: 'โครงสร้างและลำดับความคิด', maxScore: 30 },
  { id: 'creativity', label: 'ความคิดสร้างสรรค์', maxScore: 30 },
];

export function SplitScreenGradingAnnotator({
  submissionId = 'sub-demo',
  studentName = 'สมชาย ใจดี',
  rubric = DEFAULT_RUBRIC,
  initialComments = [],
  onSubmitGrade,
  maskStudent = true,
}: SplitScreenGradingAnnotatorProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [strokes, setStrokes] = useState<AnnotatorStroke[]>([]);
  const [comments, setComments] = useState<RevisionComment[]>([...initialComments]);
  const [commentText, setCommentText] = useState('');
  const [timestampSec, setTimestampSec] = useState(0);
  const [page, setPage] = useState(1);
  const [scores, setScores] = useState<Record<string, number>>(() =>
    Object.fromEntries(rubric.map((item) => [item.id, 0])),
  );
  const [state, setState] = useState<'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR'>('IDLE');
  const [error, setError] = useState<string | null>(null);
  const [traceId, setTraceId] = useState<string | null>(null);
  const drawingRef = useRef(false);

  const getPoint = useCallback((event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.max(0, event.clientX - rect.left),
      y: Math.max(0, event.clientY - rect.top),
    };
  }, []);

  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#0b1220';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#d4af37';
    ctx.lineWidth = 2;
    ctx.beginPath();
    strokes.forEach((s, idx) => {
      if (idx === 0) ctx.moveTo(s.x, s.y);
      else ctx.lineTo(s.x, s.y);
    });
    ctx.stroke();
  }, [strokes]);

  useEffect(() => {
    redraw();
  }, [redraw]);

  function handlePointerDown(event: React.PointerEvent<HTMLCanvasElement>) {
    event.currentTarget.setPointerCapture?.(event.pointerId);
    drawingRef.current = true;
    const p = getPoint(event);
    setStrokes((prev) => [...prev, { pointerType: event.pointerType || 'mouse', x: p.x, y: p.y }]);
  }

  function handlePointerMove(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    const p = getPoint(event);
    setStrokes((prev) => [...prev, { pointerType: event.pointerType || 'mouse', x: p.x, y: p.y }]);
  }

  function handlePointerUp(event: React.PointerEvent<HTMLCanvasElement>) {
    drawingRef.current = false;
    event.currentTarget.releasePointerCapture?.(event.pointerId);
  }

  function appendComment() {
    const text = commentText.trim();
    if (!text) return;
    // Append-only: never mutate existing revisions.
    setComments((prev) => [
      ...prev,
      {
        id: `${submissionId}-rev-${prev.length + 1}`,
        authorRole: 'CREATOR',
        page,
        timestampSec,
        text,
        createdAt: new Date().toISOString(),
      },
    ]);
    setCommentText('');
  }

  async function submitGrade() {
    setState('LOADING');
    setError(null);
    try {
      const result = await onSubmitGrade?.({
        submissionId,
        scores,
        comment: commentText.trim(),
        strokes,
      });
      setTraceId(result?.traceId ?? null);
      if (result?.revisionId) {
        setComments((prev) => [
          ...prev,
          {
            id: result.revisionId,
            authorRole: 'CREATOR',
            page,
            timestampSec,
            text: commentText.trim() || 'Grade submitted',
            createdAt: new Date().toISOString(),
          },
        ]);
      }
      setState('SUCCESS');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'ส่งคะแนนไม่สำเร็จ');
      const trace = `annotator-${Date.now().toString(36)}`;
      setTraceId(trace);
      setState('ERROR');
    }
  }

  const displayName = maskStudent ? maskName(studentName) : studentName;

  return (
    <section className={styles.annotator} aria-label="Split-Screen Grading Annotator" data-grading-annotator="true">
      <header className={styles.uploadHeader}>
        <div>
          <strong>ตรวจงานแบบ Split-Screen</strong>
          <p className={styles.annotatorHint}>
            ผู้เรียน: {displayName} · งาน #{submissionId} {maskStudent ? '(PDPA Masked)' : ''}
          </p>
        </div>
        <span className={styles.annotatorHint}>Pointer: pen / touch / mouse · touch-action: none บนแคนวาส</span>
      </header>

      <div className={styles.annotatorSplit}>
        <div className={styles.annotatorCanvasWrap}>
          <canvas
            ref={canvasRef}
            className={styles.annotatorCanvas}
            width={720}
            height={520}
            style={{ touchAction: 'none' }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            aria-label="Annotation canvas (Apple Pencil / touch / mouse)"
          />
        </div>

        <aside className={styles.annotatorSide} aria-label="Rubric และคอมเมนต์">
          <ul className={styles.annotatorRubric}>
            {rubric.map((item) => (
              <li key={item.id}>
                <span>{item.label}</span>
                <label>
                  <input
                    type="number"
                    min={0}
                    max={item.maxScore}
                    value={scores[item.id] ?? 0}
                    onChange={(e) =>
                      setScores((prev) => ({
                        ...prev,
                        [item.id]: Math.max(0, Math.min(item.maxScore, Number(e.target.value) || 0)),
                      }))
                    }
                    aria-label={`คะแนน ${item.label}`}
                    style={{ width: 64, minHeight: 36 }}
                  />
                  / {item.maxScore}
                </label>
              </li>
            ))}
          </ul>

          <div style={{ display: 'flex', gap: 8 }}>
            <label className={styles.annotatorHint}>
              หน้า
              <input
                type="number"
                min={1}
                value={page}
                onChange={(e) => setPage(Math.max(1, Number(e.target.value) || 1))}
                style={{ width: 56, marginLeft: 4 }}
              />
            </label>
            <label className={styles.annotatorHint}>
              วินาที
              <input
                type="number"
                min={0}
                value={timestampSec}
                onChange={(e) => setTimestampSec(Math.max(0, Number(e.target.value) || 0))}
                style={{ width: 64, marginLeft: 4 }}
              />
            </label>
          </div>

          <textarea
            className={styles.annotatorTextarea}
            placeholder="คอมเมนต์ตาม timestamp / หน้า"
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            aria-label="คอมเมนต์ให้ผู้เรียน"
          />
          <button
            type="button"
            className={`${styles.annotatorButton} ${styles.annotatorButtonSecondary}`}
            onClick={appendComment}
            disabled={!commentText.trim()}
          >
            เพิ่มคอมเมนต์ (Append-Only)
          </button>

          <ul className={styles.annotatorRevisions} aria-label="Revision comments">
            {comments.map((c) => (
              <li key={c.id}>
                [{c.authorRole}] p.{c.page} · {c.timestampSec}s — {c.text}
              </li>
            ))}
          </ul>

          <button
            type="button"
            className={styles.annotatorButton}
            onClick={() => void submitGrade()}
            disabled={state === 'LOADING'}
          >
            {state === 'LOADING' ? 'กำลังส่งคะแนน…' : 'ส่งคะแนนกลับผู้เรียน'}
          </button>

          {state === 'SUCCESS' ? (
            <p role="status" className={styles.annotatorHint} data-grading-state="SUCCESS">
              บันทึกคะแนนแล้ว {traceId ? `· traceId ${traceId}` : ''}
            </p>
          ) : null}
          {state === 'ERROR' ? (
            <p role="alert" className={styles.annotatorError} data-grading-state="ERROR">
              {error} {traceId ? `· traceId ${traceId}` : ''}
            </p>
          ) : null}
        </aside>
      </div>
    </section>
  );
}

export default SplitScreenGradingAnnotator;
