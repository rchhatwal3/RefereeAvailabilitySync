import { test } from 'node:test';
import assert from 'node:assert/strict';
import { diffAvailability } from '../services/platform/availabilityDiff.js';
import { createAvailabilityBlock } from '../models/availabilityBlock.js';

function block(source, start, end, title = 'Unavailable') {
  return createAvailabilityBlock({ source, title, start, end });
}

// Fixtures
const A = block('google', '2026-01-01T09:00:00Z', '2026-01-01T11:00:00Z');
const B = block('google', '2026-01-02T09:00:00Z', '2026-01-02T11:00:00Z');
const C = block('google', '2026-01-03T09:00:00Z', '2026-01-03T11:00:00Z');

test('empty desired and empty current -> no changes', () => {
  const diff = diffAvailability([], []);
  assert.deepEqual(diff.toAdd, []);
  assert.deepEqual(diff.toRemove, []);
  assert.deepEqual(diff.unchanged, []);
});

test('desired blocks not on platform -> toAdd', () => {
  const diff = diffAvailability([A, B], []);
  assert.equal(diff.toAdd.length, 2);
  assert.equal(diff.toRemove.length, 0);
  assert.equal(diff.unchanged.length, 0);
});

test('current blocks not desired -> toRemove', () => {
  const diff = diffAvailability([], [A, B]);
  assert.equal(diff.toAdd.length, 0);
  assert.equal(diff.toRemove.length, 2);
});

test('identical desired and current -> idempotent no-op', () => {
  const diff = diffAvailability([A, B, C], [A, B, C]);
  assert.equal(diff.toAdd.length, 0);
  assert.equal(diff.toRemove.length, 0);
  assert.equal(diff.unchanged.length, 3);
});

test('partial overlap -> only the delta is add/remove', () => {
  // desired has A, B; platform currently has B, C
  const diff = diffAvailability([A, B], [B, C]);
  assert.equal(diff.toAdd.length, 1);
  assert.equal(diff.toAdd[0].start, A.start);
  assert.equal(diff.toRemove.length, 1);
  assert.equal(diff.toRemove[0].start, C.start);
  assert.equal(diff.unchanged.length, 1);
  assert.equal(diff.unchanged[0].start, B.start);
});

test('matches on interval regardless of title/source differences', () => {
  // Same time window, different platform-assigned title/source -> unchanged.
  const desiredBlock = block('google', '2026-01-01T09:00:00Z', '2026-01-01T11:00:00Z', 'Vacation');
  const currentBlock = block('arbiter', '2026-01-01T09:00:00Z', '2026-01-01T11:00:00Z', 'Unavailable');
  const diff = diffAvailability([desiredBlock], [currentBlock]);
  assert.equal(diff.toAdd.length, 0);
  assert.equal(diff.toRemove.length, 0);
  assert.equal(diff.unchanged.length, 1);
});

test('normalizes ISO precision when matching intervals', () => {
  const desiredBlock = block('google', '2026-01-01T09:00:00Z', '2026-01-01T11:00:00Z');
  const currentBlock = block('arbiter', '2026-01-01T09:00:00.000Z', '2026-01-01T11:00:00.000Z');
  const diff = diffAvailability([desiredBlock], [currentBlock]);
  assert.equal(diff.unchanged.length, 1);
  assert.equal(diff.toAdd.length, 0);
  assert.equal(diff.toRemove.length, 0);
});

test('running the same diff twice is stable (idempotency guarantee)', () => {
  const desired = [A, B];
  const current = [B, C];
  const first = diffAvailability(desired, current);

  // Simulate applying first diff: current becomes desired.
  const afterApply = desired;
  const second = diffAvailability(desired, afterApply);

  assert.ok(first.toAdd.length + first.toRemove.length > 0); // first run had work
  assert.equal(second.toAdd.length, 0); // second run is a no-op
  assert.equal(second.toRemove.length, 0);
});
