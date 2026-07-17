// Normalized internal model for a single busy interval, regardless of
// which upstream source (Google Calendar, an .ics feed, etc.) it came from.
//
// Shape:
// {
//   id: string,
//   source: string,   // e.g. 'google', 'ical:<feed name or url>'
//   title: string,
//   start: string,     // ISO 8601
//   end: string,       // ISO 8601
//   allDay: boolean
// }

export function createAvailabilityBlock({ id, source, title, start, end, allDay = false }) {
  if (!source) {
    throw new Error('AvailabilityBlock requires a source');
  }
  if (!start || !end) {
    throw new Error('AvailabilityBlock requires start and end');
  }

  const startDate = start instanceof Date ? start : new Date(start);
  const endDate = end instanceof Date ? end : new Date(end);

  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
    throw new Error('AvailabilityBlock start/end must be valid dates');
  }

  return {
    id: id || `${source}-${startDate.toISOString()}-${endDate.toISOString()}`,
    source,
    title: title || 'Busy',
    start: startDate.toISOString(),
    end: endDate.toISOString(),
    allDay: !!allDay
  };
}
