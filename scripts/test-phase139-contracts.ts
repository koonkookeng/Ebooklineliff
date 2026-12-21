// SSOT Phase 139 §10-11 — k8s network segmentation + manifest consistency
// (default-deny ingress/egress, allow-list ports, cross-manifest selectors,
// no inline secrets, docs/memory).
// Run: npx tsx scripts/test-phase139-contracts.ts (loop 3x before mark complete per skill.md)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

let passed = 0;
function ok(name: string): void {
  passed++;
  console.log(`  ✓ ${name}`);
}

const read = (p: string): string => readFileSync(p, 'utf8');
const K8S = 'apps/backend/src/infra/k8s';
const NETPOL = `${K8S}/backend-network-policy.yaml`;

/** Split a YAML list block (`ingress:`/`egress:`) into rule chunks. */
function listRules(source: string, key: 'ingress' | 'egress'): string[] {
  const lines = source.split('\n');
  const start = lines.findIndex((l) => l.trim() === `${key}:`);
  assert.ok(start >= 0, `${key}: block missing`);
  const rules: string[][] = [];
  for (let i = start + 1; i < lines.length; i++) {
    const line = lines[i];
    if (/^ {0,2}\S/.test(line) && line.trim() !== '') break; // next sibling key
    if (/^ {4}- /.test(line)) rules.push([line]);
    else if (rules.length > 0 && /^ {6,}/.test(line)) rules[rules.length - 1].push(line);
    else if (line.trim() === '' || line.trim().startsWith('#')) continue;
  }
  return rules.map((r) => r.join('\n'));
}

// ---------- 1. NetworkPolicy shape ----------
function sectionShape(): void {
  const yml = read(NETPOL);
  assert.ok(!yml.includes('\t'), 'YAML must not contain tabs');
  assert.ok(yml.includes('apiVersion: networking.k8s.io/v1'));
  assert.ok(yml.includes('kind: NetworkPolicy'));
  assert.ok(yml.includes('name: api-green-netpol'));
  assert.ok(yml.includes('policyTypes:\n    - Ingress\n    - Egress'));
  assert.ok(yml.includes('podSelector:\n    matchLabels:\n      app: omnichannel-api\n      slot: green'));
  ok('Shape: networking.k8s.io/v1 NetworkPolicy, Ingress+Egress, api-green pod selector');
}

// ---------- 2. Ingress least privilege ----------
function sectionIngress(): void {
  const yml = read(NETPOL);
  const rules = listRules(yml, 'ingress');
  assert.equal(rules.length, 1, 'exactly one ingress rule');
  const rule = rules[0];
  assert.ok(rule.includes('namespaceSelector'));
  assert.ok(rule.includes('kubernetes.io/metadata.name: ingress-nginx'));
  assert.ok(rule.includes('port: 4000'));
  assert.ok(!/from:\s*\n\s*-\s*\{\}/.test(rule), 'no empty from (allow-all)');
  assert.ok(!rule.includes('0.0.0.0/0'));
  ok('Ingress: only ingress-nginx -> TCP 4000, no allow-all source');
}

// ---------- 3. Egress allow-list ----------
function sectionEgress(): void {
  const yml = read(NETPOL);
  const rules = listRules(yml, 'egress');
  assert.equal(rules.length, 4, 'DNS + PostgreSQL + Redis + HTTPS');
  const joined = rules.join('\n');
  for (const required of ['port: 53', 'port: 5432', 'port: 6379', 'port: 443']) {
    assert.ok(joined.includes(required), `egress missing ${required}`);
  }
  assert.ok(rules[0].includes('protocol: UDP') && rules[0].includes('protocol: TCP'), 'DNS needs UDP+TCP');
  for (const forbidden of ['port: 22', 'port: 80', 'port: 25', 'port: 3306']) {
    assert.ok(!joined.includes(forbidden), `egress must not allow ${forbidden}`);
  }
  for (const rule of rules) assert.ok(rule.includes('ports:'), 'every egress rule must be port-scoped');
  ok('Egress: DNS(53 UDP/TCP) + Postgres(5432) + Redis(6379) + HTTPS(443) only');
}

// ---------- 4. Cross-manifest consistency ----------
function sectionConsistency(): void {
  const deploy = read(`${K8S}/backend-deployment.yaml`);
  const service = read(`${K8S}/backend-service-ingress.yaml`);
  const hpa = read(`${K8S}/backend-hpa.yaml`);
  const pdb = read(`${K8S}/backend-pdb.yaml`);
  const netpol = read(NETPOL);
  assert.ok(deploy.includes('containerPort: 4000'));
  assert.ok(service.includes('targetPort: 4000'));
  for (const manifest of [deploy, pdb, netpol]) {
    assert.ok(manifest.includes('app: omnichannel-api'), 'consistent app label');
    assert.ok(manifest.includes('slot: green'), 'consistent slot label');
  }
  assert.ok(hpa.includes('name: api-green'));
  assert.ok(deploy.includes('name: api-green'));
  assert.ok(service.includes('name: api-live') && service.includes('name: omnichannel-ingress'));
  assert.ok(service.includes('host: api.omnichannel.com') && service.includes('secretName: omnichannel-tls'));
  const goLive = read('apps/backend/src/modules/health/go-live.controller.ts');
  assert.ok(goLive.includes("@Get('live')") && deploy.includes('/api/v1/healthz/live'));
  assert.ok(goLive.includes("@Get('readiness')") && deploy.includes('/api/v1/healthz/readiness'));
  ok('Consistency: labels/ports/probes/ingress agree across deployment, service, HPA, PDB, netpol');
}

// ---------- 5. Manifest security posture ----------
function sectionSecurity(): void {
  const files = ['backend-deployment.yaml', 'backend-hpa.yaml', 'backend-pdb.yaml', 'backend-service-ingress.yaml', 'backend-network-policy.yaml'];
  for (const file of files) {
    const yml = read(`${K8S}/${file}`);
    assert.ok(!yml.includes('kind: Secret'), `${file} must not inline a Secret`);
    assert.ok(!/^\s*(password|token|api[_-]?key):/im.test(yml), `${file} must not inline credentials`);
  }
  const deploy = read(`${K8S}/backend-deployment.yaml`);
  for (const control of ['runAsNonRoot: true', 'readOnlyRootFilesystem: true', 'allowPrivilegeEscalation: false', 'drop: ["ALL"]', 'seccompProfile']) {
    assert.ok(deploy.includes(control), `deployment missing security control: ${control}`);
  }
  ok('Security: secretRef only (no inline secrets), non-root/read-only/no-escalation/drop-ALL');
}

// ---------- 6. Docs + memory ----------
function sectionDocs(): void {
  const readme = read('README.md');
  assert.ok(readme.includes('Phase 139'));
  const memory = read('memory.md');
  assert.ok(memory.includes('Phase 139'));
  ok('Docs: README §11.14 updated + memory.md records Phase 139');
}

function main(): void {
  sectionShape();
  sectionIngress();
  sectionEgress();
  sectionConsistency();
  sectionSecurity();
  sectionDocs();
}

try {
  main();
  console.log(`\nPhase139 contracts: ${passed} checks passed`);
} catch (e) {
  console.error(e);
  process.exit(1);
}
