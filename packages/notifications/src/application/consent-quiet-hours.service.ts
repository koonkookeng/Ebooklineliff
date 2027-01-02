// SSOT Phase 171 §5 — Consent & Quiet Hours server-authoritative service
// Canonical: packages/notifications/src/application/consent-quiet-hours.service.ts
// - Reads/writes NotificationPreferenceDTO via the server; enforces the locked
//   `criticalSecurityBypass: true` invariant on every write.
// - Handles 409/422 drift conflicts by surfacing traceId + re-syncing server
//   preferences (StateBoundary ERROR + Retry).
import {
  NotificationPreferenceSchema,
  NotificationPreferenceUpdateSchema,
  type NotificationPreferenceUpdate,
} from '../domain/push-subscription.schema';
import type {
  NotificationPreferenceDTO,
} from '../domain/notification.types';
import type { NotificationApiClient } from '../infrastructure/notification.api';
import { newIdempotencyKey } from '../infrastructure/notification.api';

export interface PreferencesMutationResult {
  ok: boolean;
  preferences: NotificationPreferenceDTO | null;
  traceId: string | null;
  error?: string;
  conflict?: boolean;
  reSynced?: NotificationPreferenceDTO | null;
}

export interface ConsentQuietHoursService {
  load(): Promise<PreferencesMutationResult>;
  update(
    update: NotificationPreferenceUpdate,
    options?: { idempotencyKey?: string; twoFactorVerified?: boolean },
  ): Promise<PreferencesMutationResult>;
}

export function enforceCriticalSecurityBypass(
  update: NotificationPreferenceUpdate,
): NotificationPreferenceUpdate {
  // Locked invariant: callers may pass anything, but we always force `true`.
  return NotificationPreferenceUpdateSchema.parse({
    ...update,
    criticalSecurityBypass: true,
  });
}

export function createConsentQuietHoursService(
  api: NotificationApiClient,
): ConsentQuietHoursService {
  return {
    async load() {
      const res = await api.getPreferences();
      if (!res.ok || !res.data) {
        return {
          ok: false,
          preferences: null,
          traceId: res.traceId,
          error: res.error ?? 'PREFERENCES_LOAD_FAILED',
        };
      }
      const parsed = NotificationPreferenceSchema.safeParse(res.data);
      if (!parsed.success) {
        return {
          ok: false,
          preferences: null,
          traceId: res.traceId,
          error: 'PREFERENCES_SCHEMA_INVALID',
        };
      }
      return { ok: true, preferences: parsed.data, traceId: res.traceId };
    },

    async update(update, options = {}) {
      const safeUpdate = enforceCriticalSecurityBypass(update);
      const idempotencyKey = options.idempotencyKey ?? newIdempotencyKey();
      const res = await api.updatePreferences(
        safeUpdate,
        idempotencyKey,
        options.twoFactorVerified,
      );
      if (res.ok && res.data) {
        const parsed = NotificationPreferenceSchema.safeParse(res.data);
        if (parsed.success) {
          return { ok: true, preferences: parsed.data, traceId: res.traceId };
        }
        return {
          ok: false,
          preferences: null,
          traceId: res.traceId,
          error: 'PREFERENCES_SCHEMA_INVALID',
        };
      }
      // 409/422 drift → re-sync authoritative server values.
      if (res.status === 409 || res.status === 422) {
        const latest = await api.getPreferences();
        return {
          ok: false,
          preferences: null,
          traceId: res.traceId ?? latest.traceId,
          error: res.error ?? `PREFERENCES_CONFLICT_${res.status}`,
          conflict: true,
          reSynced: latest.ok ? latest.data : null,
        };
      }
      return {
        ok: false,
        preferences: null,
        traceId: res.traceId,
        error: res.error ?? 'PREFERENCES_UPDATE_FAILED',
      };
    },
  };
}
