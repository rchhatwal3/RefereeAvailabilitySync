import { google } from 'googleapis';
import { getUserTokens, updateUserTokens } from '../config/database.js';

export class GoogleCalendarService {
  constructor(userId) {
    this.userId = userId;
    this.oauth2Client = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
      process.env.GOOGLE_REDIRECT_URI
    );
  }

  async initialize() {
    const tokens = await getUserTokens(this.userId);
    
    this.oauth2Client.setCredentials({
      access_token: tokens.accessToken,
      refresh_token: tokens.refreshToken
    });

    // Handle token refresh
    this.oauth2Client.on('tokens', async (tokens) => {
      if (tokens.refresh_token) {
        await updateUserTokens(
          this.userId, 
          tokens.access_token, 
          tokens.refresh_token
        );
      } else {
        await updateUserTokens(
          this.userId, 
          tokens.access_token, 
          null
        );
      }
    });

    this.calendar = google.calendar({ version: 'v3', auth: this.oauth2Client });
  }

  async getEvents(startDate, endDate) {
    await this.initialize();
    
    const response = await this.calendar.events.list({
      calendarId: 'primary',
      timeMin: startDate.toISOString(),
      timeMax: endDate.toISOString(),
      singleEvents: true,
      orderBy: 'startTime'
    });

    return response.data.items || [];
  }

  async createEvent(eventData) {
    await this.initialize();
    
    const event = {
      summary: eventData.title,
      start: {
        dateTime: eventData.start.toISOString(),
        timeZone: 'America/New_York'
      },
      end: {
        dateTime: eventData.end.toISOString(),
        timeZone: 'America/New_York'
      },
      description: 'Blocked via Referee Calendar Sync'
    };

    const response = await this.calendar.events.insert({
      calendarId: 'primary',
      resource: event
    });

    return response.data;
  }

  async updateEvent(eventId, eventData) {
    await this.initialize();
    
    const event = {
      summary: eventData.title,
      start: {
        dateTime: eventData.start.toISOString(),
        timeZone: 'America/New_York'
      },
      end: {
        dateTime: eventData.end.toISOString(),
        timeZone: 'America/New_York'
      }
    };

    const response = await this.calendar.events.update({
      calendarId: 'primary',
      eventId: eventId,
      resource: event
    });

    return response.data;
  }

  async deleteEvent(eventId) {
    await this.initialize();
    
    await this.calendar.events.delete({
      calendarId: 'primary',
      eventId: eventId
    });
  }
}