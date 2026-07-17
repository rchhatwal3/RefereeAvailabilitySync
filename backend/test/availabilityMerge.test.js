import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeAvailability, blocksToICS } from '../services/availabilityMerge.js';
import { createAvailabilityBlock } from '../models/availabilityBlock.js';

function block(source, title, start, end) {
  return createAvailabilityBlock({ source, title, start, end });
}

test('mergeAvailability returns empty array for no input', () => {
  assert.deepEqual(mergeAvailability([]), []);
  assert.deepEqual(mergeAvailability(undefined), []);
});

test('mergeAvailability leaves disjoint blocks separate', () => {
  const blocks = [
    block('google', 'Game 1', '2026-01-01T09:00:00Z', '2026-01-01T11:00:00Z'),
    block('ical:assignr', 'Game 2', '2026-01-01T13:00:00Z', '2026-01-01T15:00:00Z')
  ];

  const merged = mergeAvailability(blocks);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].sources.length, 1);
  assert.equal(merged[1].sources.length, 1);
});

test('mergeAvailability unions overlapping blocks from different sources', () => {
  const blocks = [
    block('google', 'Personal event', '2026-01-01T09:00:00Z', '2026-01-01T11:00:00Z'),
    block('ical:assignr', 'Assigned match', '2026-01-01T10:00:00Z', '2026-01-01T12:00:00Z')
  ];

  const merged = mergeAvailability(blocks);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].start, '2026-01-01T09:00:00.000Z');
  assert.equal(merged[0].end, '2026-01-01T12:00:00.000Z');
  assert.equal(merged[0].sources.length, 2);
});

test('mergeAvailability unions touching/adjacent blocks', () => {
  const blocks = [
    block('google', 'First', '2026-01-01T09:00:00Z', '2026-01-01T10:00:00Z'),
    block('google', 'Second', '2026-01-01T10:00:00Z', '2026-01-01T11:00:00Z')
  ];

  const merged = mergeAvailability(blocks);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].start, '2026-01-01T09:00:00.000Z');
  assert.equal(merged[0].end, '2026-01-01T11:00:00.000Z');
});

test('mergeAvailability sorts unsorted input before merging', () => {
  const blocks = [
    block('google', 'Later', '2026-01-02T09:00:00Z', '2026-01-02T10:00:00Z'),
    block('google', 'Earlier', '2026-01-01T09:00:00Z', '2026-01-01T10:00:00Z')
  ];

  const merged = mergeAvailability(blocks);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].sources[0].title, 'Earlier');
  assert.equal(merged[1].sources[0].title, 'Later');
});

test('mergeAvailability chains three overlapping blocks into one', () => {
  const blocks = [
    block('a', 'A', '2026-01-01T09:00:00Z', '2026-01-01T10:30:00Z'),
    block('b', 'B', '2026-01-01T10:00:00Z', '2026-01-01T11:30:00Z'),
    block('c', 'C', '2026-01-01T11:00:00Z', '2026-01-01T12:00:00Z')
  ];

  const merged = mergeAvailability(blocks);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].start, '2026-01-01T09:00:00.000Z');
  assert.equal(merged[0].end, '2026-01-01T12:00:00.000Z');
  assert.equal(merged[0].sources.length, 3);
});

test('blocksToICS emits a VCALENDAR with one VEVENT per merged block', () => {
  const merged = mergeAvailability([
    block('google', 'Busy', '2026-01-01T09:00:00Z', '2026-01-01T10:00:00Z')
  ]);

  const ics = blocksToICS(merged, { calendarName: 'Test Calendar' });

  assert.match(ics, /BEGIN:VCALENDAR/);
  assert.match(ics, /X-WR-CALNAME:Test Calendar/);
  assert.match(ics, /BEGIN:VEVENT/);
  assert.match(ics, /DTSTART:20260101T090000Z/);
  assert.match(ics, /DTEND:20260101T100000Z/);
  assert.match(ics, /SUMMARY:Busy/);
  assert.match(ics, /END:VCALENDAR/);
});

test('blocksToICS handles an empty merged list', () => {
  const ics = blocksToICS([]);
  assert.match(ics, /BEGIN:VCALENDAR/);
  assert.match(ics, /END:VCALENDAR/);
  assert.doesNotMatch(ics, /BEGIN:VEVENT/);
});
