// SSOT — LIFF social reading page (thin server entry)
// Canonical: apps/frontend/app/(liff)/reader/[productId]/social/page.tsx
import React from 'react';
import SocialReadingClient from '../../../../../components/reader/SocialReadingClient';

export default async function LiffSocialReadingPage({
  params,
}: {
  params: Promise<{ productId: string }>;
}) {
  const { productId } = await params;
  return <SocialReadingClient productId={productId} />;
}
