// Pure functions: union busy AvailabilityBlocks across sources into a
// minimal set of non-overlapping merged intervals, and render those
// merged intervals back out as an .ics feed that external platforms
// (Assignr, ArbiterSports, Apple Calendar) can subscribe to.

/**
 * Unions overlapping/adjacent (touching) busy blocks from any number of
 * sources into a sorted, non-overlapping list. Each merged interval keeps
 * track of which source blocks contributed to it.
 *
 * @param {object[]} blocks AvailabilityBlock[] (any order, any mix of sources)
 * @returns {object[]} merged intervals: { start, end, sources: [{source, title}] }
 */
export function mergeAvailability(blocks) {
  if (!Array.isArray(blocks) || blocks.length === 0) return [];

  const sorted = [...blocks].sort(
    (a, b) => new Date(a.start).getTime() - new Date(b.start).getTime()
  );

  const merged = [];

  for (const block of sorted) {
    const startMs = new Date(block.start).getTime();
    const endMs = new Date(block.end).getTime();
    const last = merged[merged.length - 1];

    if (last && startMs <= last.endMs) {
      last.endMs = Math.max(last.endMs, endMs);
      last.end = new Date(last.endMs).toISOString();
      last.sources.push({ source: block.source, title: block.title });
    } else {
      merged.push({
        start: new Date(startMs).toISOString(),
        end: new Date(endMs).toISOString(),
        endMs,
        sources: [{ source: block.source, title: block.title }]
      });
    }
  }

  return merged.map(({ endMs, ...rest }) => rest);
}

function formatICSDate(date) {
  const d = date instanceof Date ? date : new Date(date);
  return d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
}

function escapeICSText(text) {
  return String(text)
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

/**
 * Renders merged availability intervals as a VCALENDAR feed. Each merged
 * interval becomes one opaque "Busy" VEVENT - no per-source detail is
 * leaked to the subscribing platform, only that the referee is unavailable.
 *
 * @param {object[]} mergedBlocks output of mergeAvailability()
 * @param {{calendarName?: string}} options
 * @returns {string} .ics file contents
 */
export function blocksToICS(mergedBlocks, { calendarName = 'Referee Availability' } = {}) {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//RefereeAvailabilitySync//Merged Availability//EN',
    'CALSCALE:GREGORIAN',
    `X-WR-CALNAME:${escapeICSText(calendarName)}`
  ];

  const dtstamp = formatICSDate(new Date());

  (mergedBlocks || []).forEach((block, i) => {
    const uid = `merged-${i}-${new Date(block.start).getTime()}@refereeavailabilitysync`;
    const title =
      block.sources.map((s) => s.title).filter(Boolean).join(', ') || 'Busy';

    lines.push(
      'BEGIN:VEVENT',
      `UID:${uid}`,
      `DTSTAMP:${dtstamp}`,
      `DTSTART:${formatICSDate(block.start)}`,
      `DTEND:${formatICSDate(block.end)}`,
      `SUMMARY:${escapeICSText(title)}`,
      'END:VEVENT'
    );
  });

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}
