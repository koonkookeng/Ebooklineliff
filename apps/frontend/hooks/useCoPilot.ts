// SSOT Phase 094 BDD-1 — Co-pilot studio hook (INIT/IDLE/LOADING/SUCCESS/ERROR)
// Canonical: apps/frontend/hooks/useCoPilot.ts
// - Streams outline sections via SSE with JSON fallback; polls transcribe
//   jobs by progress bands. Zero-dep beyond the co-pilot client.
'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { coPilotApi, readOutlineStream, type CoPilotStatus, type OutlineSection } from '../lib/co-pilot/co-pilot-client';

export function useCoPilot() {
  const [status, setStatus] = useState<CoPilotStatus>('INIT');
  const [error, setError] = useState<string | null>(null);
  const [sections, setSections] = useState<OutlineSection[]>([]);
  const [jobId, setJobId] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);

  // Liveness guard + poll-timer cleanup: never setState after unmount, and
  // release any in-flight poll wait when the consumer goes away.
  const alive = useRef(true);
  const pollTimers = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const pollResolvers = useRef<Set<() => void>>(new Set());
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      for (const t of pollTimers.current) clearTimeout(t);
      pollTimers.current.clear();
      for (const done of pollResolvers.current) done();
      pollResolvers.current.clear();
    };
  }, []);

  const warmed = useCallback(() => {
    setStatus((s) => (s === 'INIT' ? 'IDLE' : s));
  }, []);

  const generateOutline = useCallback(async (topic: string, targetAudience: string, difficultyLevel: string) => {
    if (!topic.trim()) return;
    setStatus('LOADING');
    setError(null);
    setSections([]);
    try {
      const streamed: OutlineSection[] = [];
      const meta = await readOutlineStream(topic.trim(), (section) => {
        streamed.push(section);
        if (alive.current) setSections([...streamed]);
      });
      if (!alive.current) return;
      if (meta.jobId) setJobId(meta.jobId);
      setProgress(100);
      setStatus('SUCCESS');
    } catch {
      if (!alive.current) return;
      try {
        const r = await coPilotApi().outline({ topic: topic.trim(), targetAudience, difficultyLevel, numberOfSections: 5 });
        if (!alive.current) return;
        setJobId(r.jobId);
        setSections(r.sections);
        setProgress(100);
        setStatus('SUCCESS');
      } catch (e) {
        if (!alive.current) return;
        setStatus('ERROR');
        setError((e as Error).message);
      }
    }
  }, []);

  const pollJob = useCallback(async (id: string) => {
    for (let i = 0; i < 20; i++) {
      if (!alive.current) return false;
      const j = await coPilotApi().job(id);
      if (!alive.current) return false;
      setProgress(j.progressPercent);
      if (j.status === 'COMPLETED') return true;
      if (j.status === 'FAILED') throw new Error(j.errorMessage ?? 'transcribe failed');
      await new Promise<void>((resolve) => {
        const done = () => {
          pollResolvers.current.delete(done);
          resolve();
        };
        pollResolvers.current.add(done);
        const t = setTimeout(() => {
          pollTimers.current.delete(t);
          done();
        }, 1500);
        pollTimers.current.add(t);
      });
    }
    return false;
  }, []);

  return { status, error, sections, jobId, progress, warmed, generateOutline, pollJob, retry: () => setStatus('IDLE') };
}
