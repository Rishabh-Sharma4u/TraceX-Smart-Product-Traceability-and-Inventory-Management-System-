import { EMPTY_VALUE } from './format';
/**
 * Date formatting utilities (SPEC §3.1, D-17, Phase 5 Part A).
 *
 * 1. formatBusinessDate(dateStr):
 *    Formats a calendar-day "YYYY-MM-DD" string without constructing a timezone-shifted
 *    Date at local midnight, guaranteeing identical day/month/year output in every
 *    browser/OS timezone (UTC, Asia/Kolkata, America/Los_Angeles, etc.).
 *
 * 2. formatTimestamp(isoInstantStr):
 *    Formats an ISO-8601 instant ("2026-10-05T04:25:33.806Z") in the user's local zone.
 */

const MONTH_NAMES_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
] as const;

const MONTH_NAMES_LONG = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
] as const;

const TIMESTAMP_OPTIONS: Intl.DateTimeFormatOptions = {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true
};

const ISO_DATE_ONLY_PATTERN = /^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

function daysInMonth(year: number, month: number): number {
  if (month === 2) {
    const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
    return isLeap ? 29 : 28;
  }
  if (month === 4 || month === 6 || month === 9 || month === 11) {
    return 30;
  }
  return 31;
}

export function parseBusinessDateParts(
  value: string | null | undefined
): { year: number; month: number; day: number } | null {
  if (!value || typeof value !== 'string') return null;
  const match = ISO_DATE_ONLY_PATTERN.exec(value.trim());
  if (!match) return null;
  const year = Number.parseInt(match[1] ?? '0', 10);
  const month = Number.parseInt(match[2] ?? '0', 10);
  const day = Number.parseInt(match[3] ?? '0', 10);
  if (day < 1 || day > daysInMonth(year, month)) {
    return null;
  }
  return { year, month, day };
}

/** Today's calendar day in the user's own time zone, as "YYYY-MM-DD". */
export function todayBusinessDate(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function isValidBusinessDate(value: string | null | undefined): value is string {
  return parseBusinessDateParts(value) !== null;
}

export { isValidBusinessDate as isValidIsoDateString };

/**
 * Formats a "YYYY-MM-DD" date-only string strictly by parsing the year, month, and day
 * components directly, never via `new Date(dateStr)` timezone conversion.
 */
export function formatBusinessDate(
  dateStr: string | null | undefined,
  style: 'short' | 'long' | 'iso' = 'short'
): string {
  if (dateStr === null || dateStr === undefined || dateStr.trim() === '') {
    return EMPTY_VALUE;
  }
  const parts = parseBusinessDateParts(dateStr);
  if (!parts) {
    return 'Invalid date';
  }
  if (style === 'iso') {
    return dateStr.trim();
  }
  const monthName =
    style === 'long'
      ? MONTH_NAMES_LONG[parts.month - 1]
      : MONTH_NAMES_SHORT[parts.month - 1];
  // Indian English order, as people in Uttarakhand write it: "8 Jan 2027" (UI fix wave 2).
  return `${parts.day} ${monthName} ${parts.year}`;
}

/**
 * Formats an ISO-8601 timestamp (Instant) in the user's local time zone, as "8 Jan 2027, 6:14 pm".
 */
export function formatTimestamp(isoInstant: string | null | undefined): string {
  if (isoInstant === null || isoInstant === undefined || isoInstant.trim() === '') {
    return EMPTY_VALUE;
  }
  const date = new Date(isoInstant);
  if (Number.isNaN(date.getTime())) {
    return 'Invalid timestamp';
  }
  return new Intl.DateTimeFormat('en-IN', TIMESTAMP_OPTIONS).format(date);
}

export { formatTimestamp as formatInstant };
