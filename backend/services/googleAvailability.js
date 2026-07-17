// Normalizes Google Calendar API event objects into AvailabilityBlocks.
// Kept separate from the OAuth/API-calling code so the mapping itself is
// a pure, easily testable function.

import { createAvailabilityBlock } from '../models/availabilityBlock.js';

/**
 * @param {object[]} googleEvents raw items from calendar.events.list()
 * @returns {object[]} AvailabilityBlock[]
 */
export function googleEventsToBlocks(googleEvents) {
  if (!Array.isArray(googleEvents)) return [];

  return googleEvents
    .filter((event) => event.start && event.end)
    .map((event) => {
      const allDay = !!event.start.date;
      return createAvailabilityBlock({
        id: event.id ? `google-${event.id}` : undefined,
        source: 'google',
        title: event.summary,
        start: allDay ? event.start.date : event.start.dateTime,
        end: allDay ? event.end.date : event.end.dateTime,
        allDay
      });
    });
}
