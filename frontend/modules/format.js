// Formatting and date helpers. Dates travel as local "YYYY-MM-DD" strings, never
// as UTC timestamps, so a trip on the 3rd is the 3rd wherever the browser is.

const LOCALE = 'en-IN';
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

const rupees = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const longDate = new Intl.DateTimeFormat(LOCALE, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const shortDate = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short' });
const weekday = new Intl.DateTimeFormat(LOCALE, { weekday: 'long' });

export const formatINR = (amount) => rupees.format(amount);

/** Parses a strict local calendar date. Returns null for anything else (including 2026-02-30). */
export function parseISODate(value) {
  if (typeof value !== 'string') return null;
  const m = ISO_DATE.exec(value);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const date = new Date(y, mo - 1, d);
  const same = date.getFullYear() === y && date.getMonth() === mo - 1 && date.getDate() === d;
  return same ? date : null;
}

const pad = (n) => String(n).padStart(2, '0');

export function toISODate(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function addDays(date, days) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

export function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function formatDateLong(iso) {
  const d = parseISODate(iso);
  return d ? longDate.format(d) : '';
}

export function formatDateShort(iso) {
  const d = parseISODate(iso);
  return d ? shortDate.format(d) : '';
}

export function formatWeekday(iso) {
  const d = parseISODate(iso);
  return d ? weekday.format(d) : '';
}

/** "05:30" -> "5:30 am" */
export function formatTime(hhmm) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm ?? '');
  if (!m) return '';
  const h = Number(m[1]);
  const suffix = h >= 12 ? 'pm' : 'am';
  return `${h % 12 === 0 ? 12 : h % 12}:${m[2]} ${suffix}`;
}

export function formatDuration(hours) {
  return hours === 1 ? '1 hour' : `${hours} hours`;
}

export function pluralize(count, one, other = `${one}s`) {
  return `${count} ${count === 1 ? one : other}`;
}

/** Normalises text for forgiving search: case, accents and spacing. */
export function normalise(text) {
  return String(text ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}
