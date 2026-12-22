# ADR-003: Core Identity & KYC — Single Writer, One Cipher, Tenant-Scoped Review

- Status: Accepted (Atomic Phase 003, PHASE-144-XZ-003; reviewed pass 4)
- Date: 2026-12-22 (recorded retrospectively during review pass 4)
- SSOT: `packages/db/prisma/schema.prisma` (User/UserAddress/CreatorKYC/CreatorPayoutAccount/KYCAuditLog), `packages/shared/src/schemas/identity.zod.ts`, `apps/backend/src/modules/{identity,kyc}`, `apps/frontend/app/(liff)/profile`, `apps/frontend/components/identity`

## Context

Phase 003 defines identity (LINE LIFF provisioning, profile, address book) and the
e-KYC schema. Later phases 085 (e-KYC verification) and 111 (fraud/queue workspace)
added writers and readers inside the same module. Pass 4 found the two writers had
drifted apart (different cipher envelopes/keys, plaintext bank columns, unknown
Prisma arguments), the review endpoints had no tenant scope, and the public KYC
view-url endpoint would presign any caller-supplied R2 key.

## Decision

1. **One KYC cipher.** `KycEncryptionService` (`KYC_ENC_KEY`, dev fallback only;
   production refuses to start without it) owns AES-256-GCM with the envelope
   `base64(iv):base64(tag):base64(ct)`. The legacy identity `CryptoService`
   delegates to the same resolver and format. `KYC_ENCRYPTION_KEY` is accepted as
   a legacy env alias; `JWT_SECRET` is never used to derive a PII key.
2. **Never store bank/tax PII in plaintext.** Both writers encrypt the bank
   account number before touching `CreatorKYC.bankAccountNumber` (legacy NOT
   NULL column) and `CreatorPayoutAccount.bankAccountNumberEnc`; identity path
   also encrypts `taxId` on the legacy column. The queue review decrypts a
   canonical envelope before masking (falls back to masking the raw value only
   for legacy rows).
3. **Payout relation uses `creatorKycId`.** `PrismaKycStore.upsertPayoutAccount`
   destructures `kycId` and writes `{ creatorKycId: kycId, ...data }`; the
   submission path always supplies the legacy NOT NULL bank columns (bank code,
   encrypted account number, account name) so first-time `CreatorKYC` creates
   validate.
4. **All KYC review surfaces are tenant-scoped.** Global roles follow the central
   admin matrix (`SUPER_ADMIN`, `FINANCE_ADMIN`); `CONTENT_MODERATOR` is pinned to
   the JWT `tenantId` and fails closed without it. Enforced in the 111 queue
   service (`getQueue`/`review`), the 085 decide path (`decideKyc`/`reviewQueue`),
   and both REST controllers plus the GraphQL resolver propagate the claim.
5. **Role gates agree on both sides.** `@RequireAdminRoles`, the in-handler
   `adminOf` and the service gate use the console allow-list roles
   (`SUPER_ADMIN`, `FINANCE_ADMIN`, `SUPPORT_STAFF`) for both `/admin/kyc` and
   `/admin/kyc111`; global scope is `SUPER_ADMIN`/`FINANCE_ADMIN`, `SUPPORT_STAFF`
   is tenant-pinned. `CONTENT_MODERATOR` is not an admin-console role (never
   passes the route guard) and stays accepted only by the off-console service
   calls. `docs/admin-role-matrix.md` is regenerated to match.
6. **Document keys are bound to their owner/row.** Self-service
   `GET /api/v1/kyc/view-url` only presigns keys under `tenants/kyc/{caller}/`
   (rejects `..`); admin `GET /admin/kyc/view-url` resolves the key from the
   requested `kycId` row and checks its tenant before audit + presign.
7. **Identity REST/GraphQL are authenticated.** `KycController` uses
   `JwtAuthGuard + TenantGuard`; `IdentityResolver` uses `GqlAuthGuard` and reads
   the actor from `ctx.req.user` with an explicit 400 when absent.
8. **Default-address flip is transactional.** The default unset + create/update
   happen in one `prisma.$transaction`; ownership is re-checked inside the tx.
9. **Keyed blind index.** `KycRiskService` uses HMAC-SHA256 keyed by the KYC
   cipher key (via `KycEncryptionService.fingerprint`) instead of an unsalted
   SHA-256 of a 13-digit national ID.
10. **PII stays out of logs.** KYC verdict notifications log only verdict +
    message id, never the Rent/Flex payload or LINE user id.
11. **Profile UI uses the canonical KYC page.** `app/(liff)/profile/kyc/page.tsx`
    re-exports `app/(liff)/creator/kyc/page.tsx` (085 submit lane) rather than
    posting the non-existent `submitCreatorKYC` mutation or `/api/vault/kyc-upload`.

## Deviations / follow-ups

- Legacy 003 `POST /identity/kyc/submit` writes only the legacy `CreatorKYC` bank
  columns (encrypted) and does not create a `CreatorPayoutAccount` row; the
  frontend now uses the 085 `/api/kyc/submit` writer. Tracked as **F-014**.
- `CreatorPayoutAccount.taxId` is still plaintext on the 085 payout upsert
  (finance withholding export reads it); encryption needs a finance-side change.
  Tracked with **F-014**.
- `api/graphql/identity.graphql` is a documented 085 consolidation: it intentionally
  omits `submitCreatorKYC` (`submitKyc` is canonical) and models `lineUserId` as
  nullable (`ID`). The phase doc SDL sketch still shows `submitCreatorKYC`; noted
  in the phase status block.
- `tests/identity/kyc.spec.ts` named in §10.1 never materialised; the executable
  gate is `scripts/test-phase003-004-contracts.ts` (Zod/checksum/address/guard/
  cipher/presign/KYC security groups, hermetic, DB-free).
- `UserAddress` partial unique index on `(userId) WHERE isDefault` is not
  expressible in the current Prisma schema; the transaction prevents the app-level
  race, a DB-level uniqueness guarantee is a follow-up.

## Consequences

- PII rows written before pass 4 with the old identity format/key cannot be
  decrypted by the canonical reader; they render masked (`X-XXXX-...`) and stay
  readable only through the legacy dev key. New writes are canonical.
- Any new KYC writer/reader must import the single resolver/envelope, not open a
  second cipher, and must pass the tenant claim for review operations.
