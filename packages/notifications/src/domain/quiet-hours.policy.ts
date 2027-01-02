// SSOT Phase 171 §5 — Quiet Hours policy helpers (display-only; server decides)
// Canonical: packages/notifications/src/domain/quiet-hours.policy.ts
// - Normalizes IANA timezones, parses HH:mm boundaries and reports whether a
//   timestamp falls in quiet hours for UI display. Critical security events
//   always bypass quiet hours (`criticalSecurityBypass: true`, locked).
import type { NotificationQuietHours } from './notification.types';
import { isCriticalSecurityNotification } from './notification.types';

export const DEFAULT_QUIET_HOURS: NotificationQuietHours = {
  enabled: false,
  startTime: '22:00',
  endTime: '07:00',
  timezone: 'Asia/Bangkok',
};

export const QUIET_HOURS_TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function isValidTimeZone(timezone: string): boolean {
  if (!timezone || typeof timezone !== 'string') return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: timezone }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

export function normalizeTimeZone(timezone: string | null | undefined): string {
  if (timezone && isValidTimeZone(timezone)) return timezone;
  return DEFAULT_QUIET_HOURS.timezone;
}

export function parseHHmm(value: string): { hours: number; minutes: number } | null {
  const match = QUIET_HOURS_TIME_PATTERN.exec(value);
  if (!match) return null;
  return { hours: Number(match[1]), minutes: Number(match[2]) };
}

export function toMinutes(value: string): number | null {
  const parsed = parseHHmm(value);
  if (!parsed) return null;
  return parsed.hours * 60 + parsed.minutes;
}

/** Local clock minutes in the target timezone for a given instant. */
export function localMinutesInZone(date: Date, timezone: string): number {
  const zone = normalizeTimeZone(timezone);
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: zone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(date);
    const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
    const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
    return hour * 60 + minute;
  } catch {
    return date.getUTCHours() * 60 + date.getUTCMinutes();
  }
}

export function isWithinQuietHours(
  quietHours: NotificationQuietHours,
  at: Date = new Date(),
): boolean {
  if (!quietHours.enabled) return false;
  const start = toMinutes(quietHours.startTime);
  const end = toMinutes(quietHours.endTime);
  if (start === null || end === null || start === end) return false;
  const current = localMinutesInZone(at, quietHours.timezone);
  if (start < end) return current >= start && current < end;
  // Overnight window, e.g. 22:00 → 07:00.
  return current >= start || current < end;
}

/**
 * Whether a push should be displayed. Critical security events ignore quiet
 * hours and category opt-outs; everything else respects both.
 */
export function shouldDeliverPush(input: {
  quietHours: NotificationQuietHours;
  categoryEnabled: boolean;
  severity?: string;
  topic?: string;
  category?: string;
  at?: Date;
}): { deliver: boolean; suppressedBy?: 'QUIET_HOURS' | 'CATEGORY_OPT_OUT'; criticalBypass: boolean } {
  const criticalBypass = isCriticalSecurityNotification(input);
  if (criticalBypass) return { deliver: true, criticalBypass: true };
  if (!input.categoryEnabled) return { deliver: false, suppressedBy: 'CATEGORY_OPT_OUT', criticalBypass: false };
  if (isWithinQuietHours(input.quietHours, input.at ?? new Date())) {
    return { deliver: false, suppressedBy: 'QUIET_HOURS', criticalBypass: false };
  }
  return { deliver: true, criticalBypass: false };
}

export function quietHoursStatusLabel(quietHours: NotificationQuietHours, at: Date = new Date()): string {
  if (!quietHours.enabled) return 'Quiet Hours ปิดอยู่';
  if (isWithinQuietHours(quietHours, at)) {
    return 'กำลังอยู่ในช่วง Quiet Hours — Critical Security ยังส่งปกติ';
  }
  return `Quiet Hours ${quietHours.startTime}–${quietHours.endTime} (${normalizeTimeZone(quietHours.timezone)})`;
}
