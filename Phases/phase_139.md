<!-- SSOT: Phases/phase_139.md (retrospective record; implementation already merged) -->
# **Atomic Phase 139: Kubernetes Network Segmentation & Manifest Audit**

## **1. Phase Metadata**

* **PHASE_ID:** PHASE-139-NETPOL
* **PHASE_NAME:** Default-Deny NetworkPolicy + Cross-Manifest Consistency
* **STATUS:** DONE (documented retrospectively 2026-12-22)
* **BUSINESS_GOAL:** จำกัด traffic เข้า/ออกของ API pods แบบ least privilege และตรวจว่า manifest ทั้งชุด (deployment, service, ingress, HPA, PDB, network policy) สอดคล้องกัน

## **2. Intent & Scope**

**IN_SCOPE_FILES**
```
apps/backend/src/infra/k8s/backend-network-policy.yaml   # ใหม่
apps/backend/src/infra/k8s/backend-deployment.yaml
apps/backend/src/infra/k8s/backend-service-ingress.yaml
apps/backend/src/infra/k8s/backend-hpa.yaml
apps/backend/src/infra/k8s/backend-pdb.yaml
README.md                                                # §11.14
```

**OUT_OF_SCOPE**
* การเปลี่ยน runtime topology หรือ image
* การใส่ secret แบบ inline ใน manifest

## **3. BDD Behavioral Contracts**

```gherkin
Feature: API pods accept only intended traffic

  Scenario: Ingress
    Given the API pod
    Then only ingress-nginx may connect on TCP 4000
    And there is no allow-all source

  Scenario: Egress
    Then DNS (53 UDP/TCP), PostgreSQL (5432), Redis (6379) and HTTPS (443) are allowed
    And everything else is denied by default

  Scenario: Manifest consistency
    Then selectors and ports match deployment, service, HPA, PDB and ingress
```

## **4. NetworkPolicy Contract**

* `apiVersion: networking.k8s.io/v1`, `kind: NetworkPolicy`
* `policyTypes: [Ingress, Egress]`
* podSelector ตรงกับ label ของ API pod (`api-green`)
* **Ingress:** จาก namespace ingress-nginx เท่านั้น → TCP 4000
* **Egress:**
  * DNS → UDP/TCP 53
  * PostgreSQL → TCP 5432
  * Redis → TCP 6379
  * External HTTPS → TCP 443
* ไม่มี `namespaceSelector: {}` หรือ `ipBlock: 0.0.0.0/0` แบบเปิดหมด

## **5. Manifest Audit**

| ไฟล์ | สิ่งที่ตรวจ |
|---|---|
| deployment | labels, containerPort 4000, probes, securityContext, secretRef |
| service-ingress | service targetPort และ ingress backend ตรงกัน |
| HPA | scaleTargetRef ตรงชื่อ deployment |
| PDB | selector ตรงกับ pod labels |
| network-policy | selector/port ตรงกับ deployment |

**Security controls ใน deployment:**
`runAsNonRoot`, `readOnlyRootFilesystem`, `allowPrivilegeEscalation: false`, `capabilities.drop: [ALL]`
Secret ใช้ `secretKeyRef` เท่านั้น ไม่มีค่า secret inline

## **6. Verification**

`scripts/test-phase139-contracts.ts` (6 groups):
policy shape, ingress least privilege, egress allow-list, cross-manifest labels/ports/probes/ingress consistency, secretRef-only + securityContext, docs/memory

## **7. Gatekeepers**

* [x] Default-deny ทั้ง ingress/egress
* [x] Least privilege ต่อ dependency
* [x] Manifest สอดคล้องกัน
* [x] ไม่มี inline secret
* [x] Security context แข็งแรง
* [x] README §11.14 + memory

## **8. Definition of Done**

* API pod คุยได้เฉพาะ path ที่ประกาศ
* Manifest ทั้งชุดตรวจสอบได้ด้วย script เดียว

---

## Review Pass 4 Status (2026-12-22)

* **STATUS:** DONE (verification-only, no rewrite needed)
* **IN_SCOPE_FILES:** Kubernetes deployment manifests (backend/frontend deployments, services, HPA, probes), security context, README §11.14, memory record, ADR-139 — present as real implementation.
* **FIXES:** none required. Reviewed: `secretRef`-only secret wiring (no inline secrets), non-root, read-only root filesystem, no privilege escalation, drop ALL capabilities, probes and HPA.
* **DOCS:** this status block.
* **CONTRACTS:** `scripts/test-phase139-contracts.ts` 6 checks (security context, docs) — all pass.
* **VERIFY:** `pnpm verify:all` ×3 (158/158); backend + frontend `tsc --noEmit`; bundle guard.
