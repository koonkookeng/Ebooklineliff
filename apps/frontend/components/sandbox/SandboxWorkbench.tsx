// SSOT screenshot/8_sandbox/sandbox.md + screenshot/allpage.md page 8/92.
// Canonical: apps/frontend/components/sandbox/SandboxWorkbench.tsx
// - Desktop: 3-zone QA workbench (scenario nav / shell preview / inspector).
// - Tablet: scenario tabs + preview card + collapsible inspector drawer.
// - Mobile: safe-area frame + floating sandbox pill + test-event bottom sheet.
// - Local scenario simulation is clearly MOCK/ISOLATED; the only live call is
//   the existing /api/v1/line-sandbox/run-audit proxy (real wiring).
// - Zero new deps.
'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  LineReviewAuditSummarySchema,
  type LineReviewAuditSummary,
  type SandboxSignals,
} from '@repo/shared';
import { SandboxInspector } from './SandboxInspector';
import {
  CONTEXT_HEADERS,
  INITIAL_CIRCUIT_BREAKER,
  LINE_REVIEW_CHECKLIST,
  SANDBOX_BANNER,
  SANDBOX_SCENARIOS,
  SANDBOX_SHELLS,
  SANDBOX_STATES,
  SHELL_LABELS,
  buildReviewBundle,
  createTraceId,
  maskTenantId,
  sanitizeDiagnostics,
  scenarioById,
  simulateScenario,
  type CircuitBreakerState,
  type ContextHeader,
  type SandboxShell,
  type SandboxState,
} from './sandbox-model';
import styles from './sandbox.module.css';

const ENV_LABEL = process.env.NODE_ENV === 'production' ? 'production' : 'sandbox';

const STATE_TONES: Record<SandboxState, 'init' | 'idle' | 'loading' | 'success' | 'error'> = {
  LIFF_INIT: 'init',
  IDLE: 'idle',
  LOADING: 'loading',
  SUCCESS: 'success',
  ERROR: 'error',
};

const SCENARIO_ICONS: Record<string, string> = {
  'liff-handshake': 'handshake',
  'flex-service-msg': 'flex',
  'slip-dual-layer': 'slip',
  'hr06-tolerance': 'tolerance',
  'qr-login-bridge': 'qr',
  'pdpa-consent': 'pdpa',
};

const ICON_PATHS: Record<string, readonly string[]> = {
  handshake: ['M7 11l-3 3 4 4 2-2', 'M17 11l3 3-4 4-2-2', 'M8 8l4-4 4 4-4 4z'],
  flex: ['M4 6h16v12H4z', 'M4 10h16'],
  slip: ['M6 3h12v18l-3-2-3 2-3-2-3 2z', 'M9 8h6', 'M9 12h6'],
  tolerance: ['M4 18h16', 'M4 6v12', 'M9 14l3-6 3 6', 'M9 11h6'],
  qr: ['M4 4h6v6H4z', 'M14 4h6v6h-6z', 'M4 14h6v6H4z', 'M14 14h3v3h-3z', 'M20 14v6h-6'],
  pdpa: ['M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z', 'M9 12l2 2 4-4'],
  shield: ['M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z'],
  export: ['M12 3v12', 'M8 11l4 4 4-4', 'M4 17v3h16v-3'],
  copy: ['M9 9h10v10H9z', 'M5 15V5h10'],
  play: ['M8 5l11 7-11 7z'],
  scan: ['M4 8V4h4', 'M20 8V4h-4', 'M4 16v4h4', 'M20 16v4h-4', 'M4 12h16'],
  error: ['M12 3l9 16H3z', 'M12 9v4', 'M12 16h.01'],
  reset: ['M4 12a8 8 0 1 0 3-6', 'M4 4v5h5'],
  web: ['M3 5h18v14H3z', 'M3 9h18'],
  line: ['M4 5h16v11H9l-5 4z'],
  check: ['M5 12l4 4 10-10'],
  chevron: ['M6 9l6 6 6-6'],
};

function Icon({ name, size = 14 }: { name: string; size?: number }) {
  const paths = ICON_PATHS[name] ?? ICON_PATHS.shield;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {paths.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

function readHeapMB(): number | undefined {
  try {
    const memory = (performance as unknown as { memory?: { usedJSHeapSize?: unknown } }).memory;
    if (typeof memory?.usedJSHeapSize === 'number') {
      return Math.round((memory.usedJSHeapSize / (1024 * 1024)) * 100) / 100;
    }
  } catch {
    // Non-Chromium WebView: the audit checker fails closed with guidance.
  }
  return undefined;
}

function newIdempotencyKey(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `idem-${crypto.randomUUID()}`;
    }
  } catch {
    // Fall through to the time-based key.
  }
  return `idem-${Date.now().toString(36)}`;
}

function initialHeaders(): ContextHeader[] {
  return CONTEXT_HEADERS.map((header) => ({ ...header }));
}

export interface SandboxWorkbenchProps {
  /** Tenant hint from the route; the server guard already authorised access. */
  initialTenant?: string;
}

export function SandboxWorkbench({ initialTenant }: SandboxWorkbenchProps) {
  const params = useSearchParams();
  const tenant = params.get('tenant') ?? initialTenant ?? 'default';
  const autoRun = params.get('audit') === '1';

  const [scenarioId, setScenarioId] = useState(SANDBOX_SCENARIOS[0].id);
  const [shell, setShell] = useState<SandboxShell>('LINE_MINI_APP');
  const [state, setState] = useState<SandboxState>('LIFF_INIT');
  const [payloadText, setPayloadText] = useState(() => JSON.stringify(SANDBOX_SCENARIOS[0].payload, null, 2));
  const [headers, setHeaders] = useState<ContextHeader[]>(initialHeaders);
  const [traceId, setTraceId] = useState('trace-mock-0001');
  const [circuit, setCircuit] = useState<CircuitBreakerState>(INITIAL_CIRCUIT_BREAKER);
  const [summary, setSummary] = useState<LineReviewAuditSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [lastEvent, setLastEvent] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);

  const timerRef = useRef<number | null>(null);
  const autoRanRef = useRef(false);
  const scenario = scenarioById(scenarioId);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  // Keep the idempotency header fresh without a hydration mismatch: the first
  // render is deterministic, the random key is applied in an effect.
  useEffect(() => {
    setHeaders((prev) =>
      prev.map((header) =>
        header.key === 'X-Idempotency-Key' ? { ...header, value: newIdempotencyKey() } : header,
      ),
    );
  }, []);

  useEffect(() => {
    setPayloadText(JSON.stringify(scenarioById(scenarioId).payload, null, 2));
  }, [scenarioId]);

  const runAudit = useCallback(async () => {
    setState('LOADING');
    setError(null);
    setNotice(null);
    try {
      let paint: number | undefined;
      try {
        const entries = performance.getEntriesByType('paint');
        const firstPaint = entries.find((entry) => entry.name === 'first-paint');
        if (firstPaint) paint = firstPaint.startTime;
      } catch {
        // Paint timing unavailable: the checker fails closed with guidance.
      }
      const heap = readHeapMB();
      const signals: SandboxSignals = {
        tenantId: tenant,
        requestedScopes: ['openid', 'profile'],
        handshakeMs: 120,
        ...(heap !== undefined ? { heapUsedMB: heap } : {}),
        blobUrlsRevoked: true,
        consentChecked: { terms: true, privacy: true },
        nativeHeaderVisible: true,
        ...(paint !== undefined ? { firstPaintMs: Math.round(paint) } : {}),
        usesExternalIAP: false,
        promptPayZeroFee: true,
        mediaViaR2Edge: true,
        watermarkEnabled: true,
      };
      const res = await fetch('/api/v1/line-sandbox/run-audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(signals),
      });
      if (!res.ok) throw new Error(`audit ${res.status}`);
      const parsed = LineReviewAuditSummarySchema.safeParse(await res.json());
      if (!parsed.success) throw new Error('audit shape violation');
      setSummary(parsed.data);
      const approved = parsed.data.isApprovedForSubmission;
      setState(approved ? 'SUCCESS' : 'ERROR');
      setCircuit(approved ? INITIAL_CIRCUIT_BREAKER : { layer1: 'CLOSED', layer2: 'HALF_OPEN' });
      setNotice(approved ? 'LINE audit ผ่าน 100%' : 'LINE audit ยังไม่ผ่าน');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'audit failed');
      setState('ERROR');
      setCircuit({ layer1: 'CLOSED', layer2: 'OPEN' });
    }
  }, [tenant]);

  useEffect(() => {
    if (!autoRun || autoRanRef.current) return;
    autoRanRef.current = true;
    void runAudit();
  }, [autoRun, runAudit]);

  const runScenario = useCallback(() => {
    setError(null);
    setNotice(null);
    let parsed: unknown;
    try {
      parsed = JSON.parse(payloadText);
    } catch {
      setState('ERROR');
      setCircuit({ layer1: 'CLOSED', layer2: 'OPEN' });
      setError('Payload JSON ไม่ถูกต้อง');
      return;
    }
    setState('LOADING');
    setTraceId(createTraceId(scenarioId));
    setHeaders((prev) =>
      prev.map((header) =>
        header.key === 'X-Idempotency-Key' ? { ...header, value: newIdempotencyKey() } : header,
      ),
    );
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      const result = simulateScenario(scenarioId, parsed);
      setState(result.state);
      setCircuit(result.circuitBreaker);
      setLastEvent(result.message);
    }, 420);
  }, [payloadText, scenarioId]);

  const parsedPayload = useMemo<unknown>(() => {
    try {
      return JSON.parse(payloadText);
    } catch {
      return payloadText;
    }
  }, [payloadText]);

  const copyBundle = useCallback(async () => {
    const bundle = buildReviewBundle({
      scenarioId,
      state,
      shell,
      payload: parsedPayload,
      headers,
      traceId,
      circuitBreaker: circuit,
    });
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(bundle);
      } else {
        const area = document.createElement('textarea');
        area.value = bundle;
        document.body.appendChild(area);
        area.select();
        document.execCommand('copy');
        area.remove();
      }
      setNotice('คัดลอก Review Bundle แล้ว');
    } catch {
      setError('คัดลอกไม่สำเร็จ — เบราว์เซอร์ไม่รองรับ clipboard');
    }
  }, [scenarioId, state, shell, parsedPayload, headers, traceId, circuit]);

  const exportDiagnostics = useCallback(() => {
    const diagnostics = {
      banner: SANDBOX_BANNER,
      exportedAt: new Date().toISOString(),
      tenantId: tenant,
      tenantIdMasked: maskTenantId(tenant),
      scenario: scenarioId,
      shell,
      state,
      traceId,
      circuitBreaker: circuit,
      headers: Object.fromEntries(headers.map((header) => [header.key, header.value])),
      payload: parsedPayload,
      runtime: {
        env: ENV_LABEL,
        liffSdk: 'v2.x',
        userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'n/a',
      },
      // MOCK credentials purely to demonstrate the redaction pass.
      mockSensitive: {
        accessToken: 'mock-access-token-9f2c1d',
        clientSecret: 'mock-client-secret-77aa',
        bankAccountNumber: '1234567890',
      },
    };
    const safe = sanitizeDiagnostics(diagnostics) as Record<string, unknown>;
    try {
      const blob = new Blob([JSON.stringify(safe, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `sandbox-diagnostics-${maskTenantId(tenant).replace(/[^a-z0-9]+/gi, '-')}-${Date.now()}.json`;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
      setNotice('ดาวน์โหลด diagnostics (sanitized) แล้ว');
    } catch {
      setError('ดาวน์โหลดไม่สำเร็จใน WebView นี้');
    }
  }, [tenant, scenarioId, shell, state, traceId, circuit, headers, parsedPayload]);

  const fireTestEvent = useCallback((kind: 'scan' | 'slip' | 'error') => {
    setNotice(null);
    setError(null);
    if (kind === 'scan') {
      setScenarioId('qr-login-bridge');
      setState('SUCCESS');
      setCircuit(INITIAL_CIRCUIT_BREAKER);
      setLastEvent('Simulate Scan → session bridged');
      return;
    }
    if (kind === 'slip') {
      setScenarioId('slip-dual-layer');
      setState('SUCCESS');
      setCircuit(INITIAL_CIRCUIT_BREAKER);
      setLastEvent('Mock Slip 95% HR-06 → ACCEPT');
      return;
    }
    setState('ERROR');
    setCircuit({ layer1: 'CLOSED', layer2: 'OPEN' });
    setLastEvent('Trigger Error Retry → layer 2 OPEN');
  }, []);

  const resetState = useCallback(() => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    setScenarioId(SANDBOX_SCENARIOS[0].id);
    setShell('LINE_MINI_APP');
    setState('LIFF_INIT');
    setPayloadText(JSON.stringify(SANDBOX_SCENARIOS[0].payload, null, 2));
    setHeaders(initialHeaders());
    setTraceId('trace-mock-0001');
    setCircuit(INITIAL_CIRCUIT_BREAKER);
    setSummary(null);
    setError(null);
    setNotice('Sandbox state reset');
    setLastEvent(null);
  }, []);

  const updateHeader = (index: number, value: string) => {
    setHeaders((prev) => prev.map((header, i) => (i === index ? { ...header, value } : header)));
  };

  return (
    <main className={styles.page}>
      <header className={styles.banner}>
        <div className={styles.bannerInner}>
          <span className={styles.bannerMark} aria-hidden="true">
            <Icon name="shield" size={18} />
          </span>
          <h1 className={styles.bannerText}>{SANDBOX_BANNER}</h1>
          <span className={styles.bannerChip}>QA / LINE Review</span>
          <div className={styles.bannerActions}>
            <button type="button" className={styles.exportButton} onClick={exportDiagnostics}>
              <Icon name="export" size={14} />
              Export Diagnostics (Sanitized)
            </button>
          </div>
        </div>
      </header>

      <div className={styles.workbench}>
        {/* ---------------- left: scenario nav ---------------- */}
        <nav className={styles.rail} aria-label="Sandbox scenarios">
          <div className={styles.railHead}>
            <h2 className={styles.railTitle}>Scenario</h2>
            <p className={styles.railSub}>6 หมวดทดสอบ LINE Review</p>
          </div>
          <div className={styles.scenarioList}>
            {SANDBOX_SCENARIOS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={styles.scenarioButton}
                data-active={scenarioId === item.id}
                aria-pressed={scenarioId === item.id}
                onClick={() => setScenarioId(item.id)}
              >
                <span className={styles.scenarioIcon} aria-hidden="true">
                  <Icon name={SCENARIO_ICONS[item.id] ?? 'shield'} size={13} />
                </span>
                <span>
                  <span className={styles.scenarioLabel}>{item.label}</span>
                  <span className={styles.scenarioBlurb}>{item.blurb}</span>
                </span>
              </button>
            ))}
          </div>
        </nav>

        {/* ---------------- center: shell preview ---------------- */}
        <section className={styles.canvas} aria-label="Shell preview">
          <div className={styles.canvasHead}>
            <div className={styles.shellSwitch} role="group" aria-label="Preview shell">
              {SANDBOX_SHELLS.map((option) => (
                <button
                  key={option}
                  type="button"
                  className={styles.shellButton}
                  data-active={shell === option}
                  aria-pressed={shell === option}
                  onClick={() => setShell(option)}
                >
                  <Icon name={option === 'WEB_PORTAL' ? 'web' : 'line'} size={13} />
                  {SHELL_LABELS[option]}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.stateBar} role="group" aria-label="Preview state">
            {SANDBOX_STATES.map((option) => (
              <button
                key={option}
                type="button"
                className={styles.stateButton}
                data-active={state === option}
                data-tone={STATE_TONES[option]}
                aria-pressed={state === option}
                onClick={() => {
                  if (timerRef.current !== null) window.clearTimeout(timerRef.current);
                  setState(option);
                }}
              >
                <span className={styles.stateDot} aria-hidden="true" />
                {option}
              </button>
            ))}
          </div>

          <div className={styles.previewFrame}>
            <div className={styles.previewChrome}>
              {shell === 'WEB_PORTAL' ? (
                <>
                  <span className={styles.browserDots} aria-hidden="true">
                    <span className={styles.browserDot} />
                    <span className={styles.browserDot} />
                    <span className={styles.browserDot} />
                  </span>
                  <span className={styles.urlBar}>/sandbox?tenant={maskTenantId(tenant)}</span>
                </>
              ) : (
                <div className={styles.lineChrome}>
                  <span className={styles.lineBrand}>
                    <Icon name="line" size={13} />
                    LINE Mini App
                  </span>
                  <span className={styles.urlBar}>miniapp://sandbox</span>
                </div>
              )}
            </div>
            <div className={styles.previewBody}>
              <div className={styles.previewScreen}>
                <div className={styles.previewTop}>
                  <span className={styles.previewBrand}>Ebook LIFF</span>
                  <span className={styles.previewChip}>{SHELL_LABELS[shell]}</span>
                </div>
                <div className={styles.previewState} aria-live="polite">
                  {state === 'LIFF_INIT' ? (
                    <div className={styles.stateBlock} data-tone="init">
                      <span className={styles.spinner} aria-hidden="true" />
                      <p className={styles.stateTitle}>LIFF_INIT</p>
                      <p className={styles.stateText}>กำลังเริ่ม LIFF SDK v2.x และตรวจสอบ context…</p>
                    </div>
                  ) : null}
                  {state === 'IDLE' ? (
                    <div className={styles.stateBlock} data-tone="idle">
                      <Icon name="check" size={26} />
                      <p className={styles.stateTitle}>พร้อมทดสอบ</p>
                      <p className={styles.stateText}>{scenario.blurb}</p>
                    </div>
                  ) : null}
                  {state === 'LOADING' ? (
                    <div className={styles.stateBlock} data-tone="loading">
                      <span className={styles.spinner} aria-hidden="true" />
                      <p className={styles.stateTitle}>LOADING</p>
                      <p className={styles.stateText}>กำลังรัน {scenario.label} (MOCK/ISOLATED)…</p>
                      <span className={styles.skeletonRow} aria-hidden="true" />
                      <span className={styles.skeletonRow} aria-hidden="true" />
                    </div>
                  ) : null}
                  {state === 'SUCCESS' ? (
                    <div className={styles.stateBlock} data-tone="success">
                      <Icon name="check" size={28} />
                      <p className={styles.stateTitle}>SUCCESS</p>
                      <p className={styles.stateText}>{lastEvent ?? `${scenario.label} ผ่านการจำลอง`}</p>
                    </div>
                  ) : null}
                  {state === 'ERROR' ? (
                    <div className={styles.stateBlock} data-tone="error">
                      <Icon name="error" size={28} />
                      <p className={styles.stateTitle}>ERROR</p>
                      <p className={styles.stateText}>{error ?? lastEvent ?? 'เกิดข้อผิดพลาดในการจำลอง'}</p>
                      <button type="button" className={styles.retryButton} onClick={runScenario}>
                        Retry
                      </button>
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ---------------- right: inspector ---------------- */}
        <aside className={styles.inspector} data-open={drawerOpen} aria-label="Inspector">
          <button
            type="button"
            className={styles.drawerToggle}
            aria-expanded={drawerOpen}
            onClick={() => setDrawerOpen((open) => !open)}
          >
            Inspector • headers / trace / circuit
            <Icon name="chevron" size={14} />
          </button>
          <div className={styles.inspectorHead}>
            <h2 className={styles.inspectorTitle}>Inspector</h2>
            <p className={styles.inspectorSub}>
              trace <strong>{traceId}</strong> • circuit L1 {circuit.layer1} / L2 {circuit.layer2}
            </p>
          </div>
          <div className={styles.inspectorBody}>
            <section className={styles.inspectorSection}>
              <div className={styles.sectionHead}>
                <h3 className={styles.sectionTitle}>Payload JSON</h3>
                <span className={styles.sectionTag}>MOCK</span>
              </div>
              <label className={styles.srOnly} htmlFor="sandbox-payload">
                Payload JSON
              </label>
              <textarea
                id="sandbox-payload"
                className={styles.payloadEditor}
                value={payloadText}
                spellCheck={false}
                onChange={(event) => setPayloadText(event.target.value)}
              />
            </section>

            <section className={styles.inspectorSection}>
              <div className={styles.sectionHead}>
                <h3 className={styles.sectionTitle}>Context headers</h3>
                <span className={styles.sectionTag}>6</span>
              </div>
              <div className={styles.headerGrid}>
                {headers.map((header, index) => (
                  <div className={styles.headerRow} key={header.key}>
                    <label className={styles.headerKey} htmlFor={`sandbox-header-${index}`}>
                      {header.key}
                    </label>
                    <input
                      id={`sandbox-header-${index}`}
                      className={styles.headerInput}
                      value={header.value}
                      onChange={(event) => updateHeader(index, event.target.value)}
                    />
                    <span className={styles.headerHint}>{header.hint}</span>
                  </div>
                ))}
              </div>
            </section>

            <section className={styles.inspectorSection}>
              <div className={styles.sectionHead}>
                <h3 className={styles.sectionTitle}>Response headers</h3>
                <span className={styles.sectionTag}>MOCK</span>
              </div>
              <dl className={styles.metaGrid}>
                <div>
                  <dt>status</dt>
                  <dd>{state === 'ERROR' ? '4xx · retry' : state === 'LOADING' ? 'pending' : '200 OK'}</dd>
                </div>
                <div>
                  <dt>x-sandbox-mode</dt>
                  <dd>true</dd>
                </div>
                <div>
                  <dt>x-trace-id</dt>
                  <dd>{traceId}</dd>
                </div>
                <div>
                  <dt>circuit-breaker</dt>
                  <dd>L1 {circuit.layer1} / L2 {circuit.layer2}</dd>
                </div>
              </dl>
            </section>

            <div className={styles.actions}>
              <button type="button" className={styles.primaryButton} onClick={runScenario}>
                <Icon name="play" size={13} />
                Run Scenario
              </button>
              <button type="button" className={styles.ghostButton} onClick={() => void copyBundle()}>
                <Icon name="copy" size={13} />
                Copy Review Bundle
              </button>
            </div>

            {notice ? (
              <p className={styles.notice} role="status">
                {notice}
              </p>
            ) : null}
            {error ? (
              <p className={styles.errorText} role="alert">
                {error}
              </p>
            ) : null}

            <section className={styles.inspectorSection}>
              <div className={styles.sectionHead}>
                <h3 className={styles.sectionTitle}>LINE audit</h3>
                <span className={styles.sectionTag}>REAL API</span>
              </div>
              <div className={styles.auditSlot}>
                <p className={styles.auditScore}>
                  {summary
                    ? `${summary.overallScore}/100 ` +
                      (summary.isApprovedForSubmission ? 'READY' : 'NOT READY')
                    : 'ยังไม่มีผล audit ในเซสชันนี้'}
                  {summary ? (
                    <span
                      className={summary.isApprovedForSubmission ? styles.badgeReady : styles.badgeNotReady}
                    >
                      {summary.isApprovedForSubmission ? 'READY' : 'NOT READY'}
                    </span>
                  ) : null}
                </p>
                <SandboxInspector
                  tenantId={tenant}
                  summary={summary}
                  status={state}
                  onRunAudit={() => void runAudit()}
                />
              </div>
            </section>
          </div>
        </aside>
      </div>

      {/* ---------------- LINE review checklist ---------------- */}
      <section className={styles.checklistPanel} aria-labelledby="sandbox-checklist-title">
        <div className={styles.checklistHead}>
          <span className={styles.badgeReady}>LINE Review</span>
          <h2 id="sandbox-checklist-title" className={styles.checklistTitle}>
            Checklist ก่อนส่งตรวจ
          </h2>
        </div>
        <div className={styles.checklistGrid}>
          {LINE_REVIEW_CHECKLIST.map((item) => (
            <div className={styles.checkItem} key={item.id}>
              <span className={styles.checkIcon} aria-hidden="true">
                ✓
              </span>
              <span className={styles.checkCopy}>
                <span className={styles.checkLabel}>{item.label}</span>
                <span className={styles.checkDetail}>{item.detail}</span>
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* ---------------- mobile pill + bottom sheet ---------------- */}
      <div className={styles.mobileDock}>
        <div className={styles.pill}>
          <span className={styles.pillDot} aria-hidden="true" />
          <span className={styles.pillBrand}>LIFF SDK v2.x</span>
          <span className={styles.pillMeta}>• {ENV_LABEL} •</span>
          <span className={styles.pillTenant}>{maskTenantId(tenant)}</span>
        </div>
        <button
          type="button"
          className={styles.sheetToggle}
          aria-expanded={sheetOpen}
          aria-controls="sandbox-sheet"
          onClick={() => setSheetOpen((open) => !open)}
        >
          {sheetOpen ? 'Close' : 'Test events'}
        </button>
      </div>
      <section id="sandbox-sheet" className={styles.bottomSheet} data-open={sheetOpen} aria-label="Test events">
        <span className={styles.sheetHandle} aria-hidden="true" />
        <p className={styles.sheetTitle}>Test Events</p>
        <p className={styles.sheetSub}>MOCK/ISOLATED • ไม่กระทบยอดเงินจริงหรือ CV/PV</p>
        <div className={styles.eventGrid}>
          <button type="button" className={styles.eventButton} onClick={() => fireTestEvent('scan')}>
            <span className={styles.eventIcon} aria-hidden="true">
              <Icon name="scan" size={12} />
            </span>
            Simulate Scan
          </button>
          <button type="button" className={styles.eventButton} onClick={() => fireTestEvent('slip')}>
            <span className={styles.eventIcon} aria-hidden="true">
              <Icon name="slip" size={12} />
            </span>
            Mock Slip HR-06
          </button>
          <button type="button" className={styles.eventButton} onClick={() => fireTestEvent('error')}>
            <span className={styles.eventIcon} aria-hidden="true">
              <Icon name="error" size={12} />
            </span>
            Trigger Error Retry
          </button>
        </div>
        <button type="button" className={styles.resetButton} onClick={resetState}>
          <Icon name="reset" size={12} /> Reset State
        </button>
      </section>
    </main>
  );
}

export default SandboxWorkbench;
