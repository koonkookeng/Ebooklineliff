// SSOT Phase 168 — Push Client & Badging API bridge
// Canonical: apps/frontend/infrastructure/client-pwa/push-client.ts

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || '';

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  const output = new Uint8Array(new ArrayBuffer(rawData.length));
  for (let i = 0; i < rawData.length; ++i) output[i] = rawData.charCodeAt(i);
  return output;
}

// Note: permission prompts are only triggered by an explicit user gesture.
export async function subscribeToPush(): Promise<PushSubscription | null> {
  if (
    typeof window === 'undefined' ||
    typeof Notification === 'undefined' ||
    !('serviceWorker' in navigator) ||
    !('PushManager' in window)
  ) {
    return null;
  }
  if (Notification.permission !== 'granted') return null;

  const registration = await navigator.serviceWorker.ready;
  const existing = await registration.pushManager.getSubscription();
  if (existing) return existing;

  if (!VAPID_PUBLIC_KEY) return null;
  try {
    const sub = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
    });
    return sub;
  } catch {
    return null;
  }
}

export async function unsubscribeFromPush(): Promise<boolean> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return false;
  try {
    const registration = await navigator.serviceWorker.ready;
    const sub = await registration.pushManager?.getSubscription?.();
    if (sub) return await sub.unsubscribe();
  } catch {
    // ignore
  }
  return false;
}

export async function setAppBadgeCount(count: number): Promise<void> {
  try {
    const nav = navigator as Navigator & { setAppBadge?: (n?: number) => Promise<void> };
    if (typeof nav.setAppBadge === 'function') {
      if (count > 0) await nav.setAppBadge(count);
      else await nav.setAppBadge();
    }
  } catch {
    // best effort
  }
}

export async function clearAppBadgeCount(): Promise<void> {
  try {
    const nav = navigator as Navigator & { clearAppBadge?: () => Promise<void> };
    if (typeof nav.clearAppBadge === 'function') {
      await nav.clearAppBadge();
    }
  } catch {
    // best effort
  }
}
