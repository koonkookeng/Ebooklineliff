// SSOT Phase 077 §2.1 — Buyer tracking stepper (dep-free, <25MB)
// Canonical: apps/frontend/components/fulfillment/TrackingStepper.tsx
// - Native progress stepper driven by trackingStages(); carrier brand bar.
// - Zero-dep (React only).
'use client';

import React from 'react';
import { carrierBrand, trackingStages } from '@repo/shared';

export function TrackingStepper({ carrier, status }: { carrier: string; status: string }) {
  const brand = carrierBrand(carrier);
  const stages = trackingStages(status);
  return (
    <div>
      <div
        style={{
          background: brand.bg,
          color: brand.fg,
          padding: '10px 12px',
          borderRadius: 10,
          border: '1px solid rgba(148,163,184,0.16)',
          fontSize: 13,
          fontWeight: 700,
        }}
      >
        <span>ผู้ให้บริการขนส่ง: {carrier}</span>
      </div>
      <ol style={{ listStyle: 'none', padding: 0, margin: '14px 0 0', display: 'flex', flexDirection: 'column', gap: 10 }}>
        {stages.map((s) => (
          <li key={s.key} style={{ display: 'flex', gap: 10, alignItems: 'center', opacity: s.done ? 1 : 0.55 }}>
            <span
              aria-hidden="true"
              style={{
                width: 20,
                height: 20,
                borderRadius: '50%',
                background: s.done ? '#10b981' : 'rgba(148,163,184,0.18)',
                color: s.done ? '#042016' : '#93a7bf',
                fontSize: 11,
                fontWeight: 700,
                textAlign: 'center',
                lineHeight: '20px',
                flexShrink: 0,
                border: s.done ? '1px solid rgba(16,185,129,0.45)' : '1px solid rgba(148,163,184,0.2)',
              }}
            >
              {s.done ? '✓' : '•'}
            </span>
            <span style={{ fontSize: 13, color: s.done ? '#e8eef7' : '#93a7bf', lineHeight: 1.5 }}>{s.label}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
