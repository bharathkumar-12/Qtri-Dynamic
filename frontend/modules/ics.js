// A minimal iCalendar (.ics) writer, so a booking can go into any calendar app.
// Times are "floating" local times: 5:30 am means 5:30 am wherever you are.

import { parseISODate } from './format.js';

const pad = (n) => String(n).padStart(2, '0');

function stamp(date) {
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}T${pad(date.getHours())}${pad(date.getMinutes())}00`;
}

function utcStamp(date) {
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`;
}

/** RFC 5545 text escaping. */
export function escapeText(text) {
  return String(text).replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/** Folds long lines at 75 octets, never splitting a UTF-8 character. */
export function foldLine(line) {
  const encoder = new TextEncoder();
  if (encoder.encode(line).length <= 75) return line;
  const parts = [];
  let current = '';
  let bytes = 0;
  let limit = 75;
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (bytes + size > limit) {
      parts.push(current);
      current = '';
      bytes = 0;
      limit = 74; // continuation lines start with a space
    }
    current += char;
    bytes += size;
  }
  parts.push(current);
  return parts.join('\r\n ');
}

/**
 * @param {object} booking    a stored booking
 * @param {object} adventure  its catalogue entry (for duration and meeting point)
 */
export function buildICS(booking, adventure, now = new Date()) {
  const day = parseISODate(booking.date);
  if (!day) throw new Error('Booking has no valid date.');
  const [h, m] = (booking.start ?? '09:00').split(':').map(Number);
  const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m);
  const end = new Date(start.getTime() + (adventure?.duration ?? 2) * 3600 * 1000);

  const description = [
    `Booking reference ${booking.id}`,
    `${booking.guests} ${booking.guests === 1 ? 'guest' : 'guests'}, booked under ${booking.name}`,
    adventure?.meeting ? `Meeting point: ${adventure.meeting}` : '',
    'Free cancellation until 24 hours before the start.',
  ]
    .filter(Boolean)
    .join('\n');

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//QTrip//Adventure booking//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${booking.id}@qtrip.invalid`,
    `DTSTAMP:${utcStamp(now)}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${escapeText(booking.adventureName)}`,
    `LOCATION:${escapeText(adventure?.meeting ?? '')}`,
    `DESCRIPTION:${escapeText(description)}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeText(`${booking.adventureName} starts soon`)}`,
    'TRIGGER:-PT12H',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return `${lines.map(foldLine).join('\r\n')}\r\n`;
}
