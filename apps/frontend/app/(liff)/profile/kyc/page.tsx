// SSOT Phase 003 §6.1 route — e-KYC submission (5-state, RAM-guarded).
// Canonical implementation: apps/frontend/app/(liff)/creator/kyc/page.tsx
// (Phase 085/111 lane: watermarked WebP base64 via processKycDocumentToBase64,
// submitted through submitCreatorKyc111). The 003 sketch's `/api/vault/kyc-upload`
// route and `submitCreatorKYC` GraphQL mutation do not exist in this repo
// (identity.graphql documents the mutation as intentionally absent), so this
// route re-exports the working canonical page instead of keeping a dead form.
export { default } from '../../creator/kyc/page';
