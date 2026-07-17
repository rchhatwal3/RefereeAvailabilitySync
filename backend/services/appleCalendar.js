import { createDAVClient } from 'tsdav';
import { getUserTokens } from '../config/database.js';

export class AppleCalendarService {
  constructor(userId) {
    this.userId = userId;
  }

  async initialize() {
    const tokens = await getUserTokens(this.userId);
    
    // Note: Apple Calendar via CalDAV still requires app-specific password
    // OAuth tokens from Sign in with Apple don't provide CalDAV access
    // This is a limitation of Apple's services
    
    this.client = await createDAVClient({
      serverUrl: 'https://caldav.icloud.com',
      credentials: {
        username: tokens.email, // User's iCloud email
        password: tokens.appSpecificPassword // Need to store this separately
      },
      authMethod: 'Basic',
      defaultAccountType: 'caldav'
    });
    
    await this.client.login();
  }

  async getEvents(startDate, endDate) {
    await this.initialize();
    
    const calendars = await this.client.fetchCalendars();
    const events = [];
    
    for (const calendar of calendars) {
      const calEvents = await this.client.fetchCalendarObjects({
        calendar: calendar,
        timeRange: {
          start: startDate.toISOString(),
          end: endDate.toISOString()
        }
      });
      events.push(...calEvents);
    }
    
    return events;
  }

  async createEvent(eventData) {
    await this.initialize();
    
    const calendar = (await this.client.fetchCalendars())[0];
    
    const icalString = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//Referee Calendar Sync//EN
BEGIN:VEVENT
UID:${Date.now()}@refereeapp
DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').split('.')[0]}Z
DTSTART:${eventData.start.toISOString().replace(/[-:]/g, '').split('.')[0]}Z
DTEND:${eventData.end.toISOString().replace(/[-:]/g, '').split('.')[0]}Z
SUMMARY:${eventData.title}
DESCRIPTION:Blocked via Referee Calendar Sync
END:VEVENT
END:VCALENDAR`;

    await this.client.createCalendarObject({
      calendar: calendar,
      filename: `${Date.now()}.ics`,
      iCalString: icalString
    });
  }
}