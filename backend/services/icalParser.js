// Minimal RFC 5545 (.ics) parser: extracts VEVENT blocks (UID, SUMMARY,
// DTSTART, DTEND) and normalizes them into AvailabilityBlock objects.
//
// Deliberately not a full iCal implementation - no RRULE recurrence
// expansion, no timezone database lookups (TZID is treated as local time
// via the Date constructor). This covers the common case for
// Assignr/ArbiterSports "subscribe" feeds and Apple Calendar exports,
// which emit discrete VEVENTs. Pure function - no I/O - so it's easy to
// unit test.

import { createAvailabilityBlock } from '../models/availabilityBlock.js';

// RFC 5545 line folding: a line starting with a space or tab is a
// continuation of the previous line.
function unfoldLines(icsText) {
  const rawLines = icsText.split(/\r\n|\n|\r/);
  const lines = [];

  for (const line of rawLines) {
    if ((line.startsWith(' ') || line.startsWith('\t')) && lines.length > 0) {
      lines[lines.length - 1] += line.slice(1);
    } else {
      lines.push(line);
    }
  }

  return lines;
}

function parseICalDate(value, params) {
  const isDateOnly = params.includes('VALUE=DATE') || /^\d{8}$/.test(value);

  if (isDateOnly) {
    const y = value.slice(0, 4);
    const m = value.slice(4, 6);
    const d = value.slice(6, 8);
    return { date: new Date(`${y}-${m}-${d}T00:00:00Z`), allDay: true };
  }

  const match = value.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z)?$/);
  if (!match) {
    return { date: new Date(value), allDay: false };
  }

  const [, y, mo, d, h, mi, s, z] = match;
  const iso = `${y}-${mo}-${d}T${h}:${mi}:${s}${z ? 'Z' : ''}`;
  return { date: new Date(iso), allDay: false };
}

function unescapeICSText(text) {
  return text
    .replace(/\\n/gi, ' ')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\');
}

/**
 * @param {string} icsText raw .ics file contents
 * @param {string} source label to tag each resulting block with (e.g. feed name/url)
 * @returns {object[]} AvailabilityBlock[]
 */
export function parseICS(icsText, source = 'ical') {
  if (!icsText || typeof icsText !== 'string') return [];

  const lines = unfoldLines(icsText);
  const blocks = [];
  let current = null;

  for (const line of lines) {
    const trimmed = line.trim();

    if (trimmed === 'BEGIN:VEVENT') {
      current = {};
      continue;
    }

    if (trimmed === 'END:VEVENT') {
      if (current && current.dtstart && current.dtend) {
        try {
          blocks.push(
            createAvailabilityBlock({
              id: current.uid ? `${source}-${current.uid}` : undefined,
              source,
              title: current.summary,
              start: current.dtstart.date,
              end: current.dtend.date,
              allDay: current.dtstart.allDay
            })
          );
        } catch {
          // Skip malformed events rather than failing the whole feed.
        }
      }
      current = null;
      continue;
    }

    if (!current) continue;

    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;

    const rawKey = line.slice(0, colonIdx);
    const value = line.slice(colonIdx + 1);
    const [key, ...paramParts] = rawKey.split(';');

    switch (key) {
      case 'UID':
        current.uid = value;
        break;
      case 'SUMMARY':
        current.summary = unescapeICSText(value);
        break;
      case 'DTSTART':
        current.dtstart = parseICalDate(value, paramParts);
        break;
      case 'DTEND':
        current.dtend = parseICalDate(value, paramParts);
        break;
      default:
        break;
    }
  }

  return blocks;
}
