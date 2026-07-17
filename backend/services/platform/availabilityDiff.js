// Pure diff logic for platform write-back.
//
// Given the DESIRED set of busy intervals (the merged AvailabilityBlocks
// from the read-out side) and the CURRENT set already present on a
// platform, compute the minimal set of changes needed to make the
// platform match. This is what makes write-back idempotent: if the
// platform already matches, both toAdd and toRemove are empty and the
// writer performs no actions.
//
// Blocks are matched purely on their busy interval (start + end). Title
// and source are intentionally ignored - two platforms won't agree on
// titles, and what matters for availability is the time window, not the
// label. Time comparison is normalized to ISO strings so '2026-01-01T09:00:00Z'
// and '2026-01-01T09:00:00.000Z' compare equal.

function intervalKey(block) {
  return `${new Date(block.start).toISOString()}|${new Date(block.end).toISOString()}`;
}

/**
 * @param {object[]} desired AvailabilityBlock[] - what the platform SHOULD show
 * @param {object[]} current AvailabilityBlock[] - what the platform currently shows
 * @returns {{toAdd: object[], toRemove: object[], unchanged: object[]}}
 */
export function diffAvailability(desired = [], current = []) {
  const desiredByKey = new Map();
  for (const block of desired) {
    desiredByKey.set(intervalKey(block), block);
  }

  const currentByKey = new Map();
  for (const block of current) {
    currentByKey.set(intervalKey(block), block);
  }

  const toAdd = [];
  const unchanged = [];
  for (const [key, block] of desiredByKey) {
    if (currentByKey.has(key)) {
      unchanged.push(block);
    } else {
      toAdd.push(block);
    }
  }

  const toRemove = [];
  for (const [key, block] of currentByKey) {
    if (!desiredByKey.has(key)) {
      toRemove.push(block);
    }
  }

  return { toAdd, toRemove, unchanged };
}
