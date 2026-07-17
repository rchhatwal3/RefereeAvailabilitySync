import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseICS } from '../services/icalParser.js';

test('parses a single VEVENT with UTC datetimes', () => {
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'BEGIN:VEVENT',
    'UID:event-1@example.com',
    'DTSTART:20260717T090000Z',
    'DTEND:20260717T110000Z',
    'SUMMARY:U10 Match',
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n');

  const blocks = parseICS(ics, 'ical:test-feed');

  assert.equal(blocks.length, 1);
  assert.equal(blocks[0].source, 'ical:test-feed');
  assert.equal(blocks[0].title, 'U10 Match');
  assert.equal(blocks[0].start, '2026-07-17T09:00:00.000Z');
  assert.equal(blocks[0].end, '2026-07-17T11:00:00.000Z');
  assert.equal(blocks[0].allDay, false);
  assert.equal(blocks[0].id, 'ical:test-feed-event-1@example.com');
});

test('parses multiple VEVENTs', () => {
  const ics = [
    'BEGIN:VCALENDAR',
    'BEGIN:VEVENT',
    'UID:e1',
    'DTSTART:20260101T100000Z',
    'DTEND:20260101T110000Z',
    'SUMMARY:Game A',
    'END:VEVENT',
    'BEGIN:VEVENT',
    'UID:e2',
    'DTSTART:20260102T100000Z',
    'DTEND:20260102T110000Z',
    'SUMMARY:Game B',
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n');

  const blocks = parseICS(ics, 'source');
  assert.equal(blocks.length, 2);
  assert.equal(blocks[0].title, 'Game A');
  assert.equal(blocks[1].title, 'Game B');
});

test('parses all-day events (VALUE=DATE)', () => {
  const ics = [
    'BEGIN:VCALENDAR',
    'BEGIN:VEVENT',
    'UID:allday-1',
    'DTSTART;VALUE=DATE:20260301',
    'DTEND;VALUE=DATE:20260302',
    'SUMMARY:Tournament',
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n');

  const blocks = parseICS(ics, 'source');
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0].allDay, true);
  assert.equal(blocks[0].start, '2026-03-01T00:00:00.000Z');
  assert.equal(blocks[0].end, '2026-03-02T00:00:00.000Z');
});

test('unfolds RFC 5545 folded (continuation) lines', () => {
  const ics = [
    'BEGIN:VCALENDAR',
    'BEGIN:VEVENT',
    'UID:folded-1',
    'DTSTART:20260101T090000Z',
    'DTEND:20260101T100000Z',
    'SUMMARY:This is a very long summary that wraps across',
    '  multiple physical lines per the spec',
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n');

  const blocks = parseICS(ics, 'source');
  assert.equal(blocks.length, 1);
  assert.equal(
    blocks[0].title,
    'This is a very long summary that wraps across multiple physical lines per the spec'
  );
});

test('skips a VEVENT missing DTEND rather than throwing', () => {
  const ics = [
    'BEGIN:VCALENDAR',
    'BEGIN:VEVENT',
    'UID:broken-1',
    'DTSTART:20260101T090000Z',
    'SUMMARY:No end time',
    'END:VEVENT',
    'BEGIN:VEVENT',
    'UID:ok-1',
    'DTSTART:20260101T090000Z',
    'DTEND:20260101T100000Z',
    'SUMMARY:Fine',
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n');

  const blocks = parseICS(ics, 'source');
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0].title, 'Fine');
});

test('unescapes SUMMARY text', () => {
  const ics = [
    'BEGIN:VCALENDAR',
    'BEGIN:VEVENT',
    'UID:esc-1',
    'DTSTART:20260101T090000Z',
    'DTEND:20260101T100000Z',
    'SUMMARY:Field 3\\, Building A\\; North side',
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n');

  const blocks = parseICS(ics, 'source');
  assert.equal(blocks[0].title, 'Field 3, Building A; North side');
});

test('returns an empty array for empty/invalid input', () => {
  assert.deepEqual(parseICS(''), []);
  assert.deepEqual(parseICS(null), []);
  assert.deepEqual(parseICS(undefined), []);
  assert.deepEqual(parseICS('not an ics file at all'), []);
});
