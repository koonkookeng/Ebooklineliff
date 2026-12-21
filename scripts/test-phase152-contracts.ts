// SSOT Phase 152 §10-11 — on-call rotation template contracts (sections,
// severity alignment, no PII/secrets, handoff completeness, runbook link).
// Run: npx tsx scripts/test-phase152-contracts.ts (loop 3x before mark complete per skill.md)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

let passed = 0;
function ok(name: string): void {
  passed++;
  console.log(`  ✓ ${name}`);
}

const read = (p: string): string => readFileSync(p, 'utf8');
const DOC = 'docs/on-call-rotation.md';

// ---------- 1. Sections ----------
function sectionSections(): void {
  const doc = read(DOC);
  for (const heading of [
    '## 1. Purpose',
    '## 2. Roles',
    '## 3. Weekly rotation',
    '## 4. Handoff checklist',
    '## 5. Response expectations',
    '## 6. Escalation contacts',
    '## 7. Access checklist',
    '## 8. Incident handoff message template',
    '## 9. Review cadence',
  ]) {
    assert.ok(doc.includes(heading), `missing section: ${heading}`);
  }
  ok('Sections: purpose, roles, rotation, handoff, response, escalation, access, template, review');
}

// ---------- 2. Severity aligned with the runbook ----------
function sectionSeverity(): void {
  const doc = read(DOC);
  const runbook = read('docs/operations-runbook.md');
  for (const sev of ['SEV1', 'SEV2', 'SEV3', 'SEV4']) {
    assert.ok(doc.includes(sev), `rotation missing ${sev}`);
    assert.ok(runbook.includes(sev), `runbook missing ${sev}`);
  }
  assert.ok(doc.includes('docs/operations-runbook.md'));
  assert.ok(runbook.includes('docs/on-call-rotation.md'), 'runbook must link the rotation template');
  ok('Severity: SEV1-4 consistent with the runbook and both documents cross-link');
}

// ---------- 3. No real PII or secrets, placeholders only ----------
function sectionPii(): void {
  const doc = read(DOC);
  assert.ok(!/\b0[689]\d{8}\b/.test(doc), 'no Thai phone numbers');
  assert.ok(!/\+66\d/.test(doc), 'no international phone numbers');
  assert.ok(!/[\w.+-]+@(?!example\.com)[\w-]+\.[a-z]{2,}/i.test(doc), 'no real email addresses');
  assert.ok(!/(ghp_|sk_live|AKIA|Bearer\s+[A-Za-z0-9]{20,})/.test(doc), 'no tokens');
  assert.ok(doc.includes('{{'), 'unknowns must be explicit placeholders');
  assert.ok(doc.includes('ห้ามใส่เบอร์โทร/อีเมลส่วนตัวหรือ secret'), 'the rule must be stated');
  ok('PII: placeholders only, no phones/emails/tokens, rule stated');
}

// ---------- 4. Handoff is complete ----------
function sectionHandoff(): void {
  const doc = read(DOC);
  for (const item of [
    'incident ที่ยังไม่ปิด',
    'deploy/release ที่ค้างอยู่',
    'secret/certificate ที่ใกล้หมดอายุ',
    'workaround',
    'alert ที่ mute',
    'drill/backup',
  ]) {
    assert.ok(doc.includes(item), `handoff missing: ${item}`);
  }
  ok('Handoff: incidents, deploys, expiring secrets, workarounds, muted alerts, drills');
}

// ---------- 5. Access + rotation hygiene ----------
function sectionHygiene(): void {
  const doc = read(DOC);
  assert.ok(doc.includes('ห้าม primary และ secondary เป็นคนเดียวกัน'));
  assert.ok(doc.includes('drill อย่างน้อย 1 ครั้ง'));
  assert.ok(doc.includes('postmortem'));
  ok('Hygiene: no solo on-call, drill before first shift, postmortem review loop');
}

// ---------- 6. Memory ----------
function sectionMemory(): void {
  assert.ok(read('memory.md').includes('Phase 152'));
  ok('Memory: Phase 152 recorded');
}

function main(): void {
  sectionSections();
  sectionSeverity();
  sectionPii();
  sectionHandoff();
  sectionHygiene();
  sectionMemory();
}

try {
  main();
  console.log(`\nPhase152 contracts: ${passed} checks passed`);
} catch (e) {
  console.error(e);
  process.exit(1);
}
