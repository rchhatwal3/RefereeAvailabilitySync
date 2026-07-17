import express from 'express';
import session from 'express-session';
import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import { google } from 'googleapis';
import cors from 'cors';
import cron from 'node-cron';
import dotenv from 'dotenv';
import axios from 'axios';
import crypto from 'crypto';
import { fetchICSFeed } from './services/icalFeedService.js';
import { googleEventsToBlocks } from './services/googleAvailability.js';
import { mergeAvailability, blocksToICS } from './services/availabilityMerge.js';
import { logger } from './utils/logger.js';

dotenv.config();

const app = express();

// In-memory storage (no database needed for testing)
const users = new Map(); // userId -> user data
let currentUserId = 1;

// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true
}));
app.use(express.json());
app.use(session({
  secret: process.env.SESSION_SECRET || 'dev-secret',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: false, // set to true in production with HTTPS
    maxAge: 24 * 60 * 60 * 1000
  }
}));
app.use(passport.initialize());
app.use(passport.session());

// Passport configuration
passport.use(new GoogleStrategy({
  clientID: process.env.GOOGLE_CLIENT_ID,
  clientSecret: process.env.GOOGLE_CLIENT_SECRET,
  callbackURL: process.env.GOOGLE_REDIRECT_URI,
  scope: ['profile', 'email', 'https://www.googleapis.com/auth/calendar']
},
async (accessToken, refreshToken, profile, done) => {
  try {
    // Store user in memory
    const user = {
      id: currentUserId++,
      provider: 'google',
      providerId: profile.id,
      email: profile.emails[0].value,
      name: profile.displayName,
      accessToken,
      refreshToken,
      feedUrls: [], // configured .ics feed sources (Assignr/ArbiterSports/Apple exports)
      feedToken: crypto.randomBytes(16).toString('hex') // opaque token for the public .ics subscribe URL
    };

    users.set(user.id, user);
    return done(null, user);
  } catch (error) {
    return done(error, null);
  }
}));

passport.serializeUser((user, done) => {
  done(null, user.id);
});

passport.deserializeUser((id, done) => {
  const user = users.get(id);
  done(null, user);
});

// Routes

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Auth routes
app.get('/api/auth/google', 
  passport.authenticate('google', { 
    scope: ['profile', 'email', 'https://www.googleapis.com/auth/calendar'],
    accessType: 'offline',
    prompt: 'consent'
  })
);

app.get('/api/auth/google/callback',
  passport.authenticate('google', { failureRedirect: '/login' }),
  (req, res) => {
    res.redirect(`${process.env.FRONTEND_URL}?auth=success&provider=google`);
  }
);

app.post('/api/auth/logout', (req, res) => {
  req.logout((err) => {
    if (err) {
      return res.status(500).json({ error: 'Logout failed' });
    }
    res.json({ message: 'Logged out successfully' });
  });
});

app.get('/api/auth/me', (req, res) => {
  if (req.isAuthenticated()) {
    res.json({ 
      user: {
        id: req.user.id,
        name: req.user.name,
        email: req.user.email,
        provider: req.user.provider
      }
    });
  } else {
    res.status(401).json({ error: 'Not authenticated' });
  }
});

// Calendar routes
app.get('/api/calendar/events', async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ error: 'Not authenticated' });
  }

  try {
    const user = users.get(req.user.id);
    
    const oauth2Client = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
      process.env.GOOGLE_REDIRECT_URI
    );
    
    oauth2Client.setCredentials({
      access_token: user.accessToken,
      refresh_token: user.refreshToken
    });

    const calendar = google.calendar({ version: 'v3', auth: oauth2Client });
    
    const startDate = new Date();
    const endDate = new Date();
    endDate.setMonth(endDate.getMonth() + 1);
    
    const response = await calendar.events.list({
      calendarId: 'primary',
      timeMin: startDate.toISOString(),
      timeMax: endDate.toISOString(),
      singleEvents: true,
      orderBy: 'startTime'
    });

    res.json({ events: response.data.items || [] });
  } catch (error) {
    console.error('Error fetching events:', error);
    res.status(500).json({ error: 'Failed to fetch events' });
  }
});

app.post('/api/calendar/events', async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ error: 'Not authenticated' });
  }

  try {
    const user = users.get(req.user.id);
    const { title, start, end, allDay } = req.body;
    
    const oauth2Client = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
      process.env.GOOGLE_REDIRECT_URI
    );
    
    oauth2Client.setCredentials({
      access_token: user.accessToken,
      refresh_token: user.refreshToken
    });

    const calendar = google.calendar({ version: 'v3', auth: oauth2Client });
    
    const event = {
      summary: title,
      start: allDay ? { date: start.split('T')[0] } : { dateTime: start },
      end: allDay ? { date: end.split('T')[0] } : { dateTime: end },
      description: 'Blocked via Referee Calendar Sync'
    };

    const response = await calendar.events.insert({
      calendarId: 'primary',
      resource: event
    });

    res.json({ event: response.data });
  } catch (error) {
    console.error('Error creating event:', error);
    res.status(500).json({ error: 'Failed to create event' });
  }
});

// Availability read-out: normalizes bookings from Google Calendar and any
// configured .ics feed URLs (Assignr/ArbiterSports subscribe feeds, Apple
// Calendar CalDAV export) into a single merged busy-time view, and exposes
// it as an .ics feed those platforms can subscribe back to. This is the
// safe interoperability path - writing availability blocks into
// ArbiterSports/RefInsight is not implemented; see MANUAL_TODOS.md.

async function getGoogleBlocksForUser(user) {
  if (!user.accessToken) return [];

  const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
  );

  oauth2Client.setCredentials({
    access_token: user.accessToken,
    refresh_token: user.refreshToken
  });

  const calendar = google.calendar({ version: 'v3', auth: oauth2Client });

  const startDate = new Date();
  const endDate = new Date();
  endDate.setMonth(endDate.getMonth() + 3);

  const response = await calendar.events.list({
    calendarId: 'primary',
    timeMin: startDate.toISOString(),
    timeMax: endDate.toISOString(),
    singleEvents: true,
    orderBy: 'startTime'
  });

  return googleEventsToBlocks(response.data.items || []);
}

async function getFeedBlocksForUser(user) {
  const results = await Promise.all(
    (user.feedUrls || []).map((feed) =>
      fetchICSFeed(feed.url, feed.name || `ical:${feed.url}`)
    )
  );
  return results.flat();
}

// List/add/remove the .ics feed URLs (Assignr/ArbiterSports/Apple export)
// that get folded into this user's merged availability.
app.get('/api/availability/sources', (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ error: 'Not authenticated' });
  }

  const user = users.get(req.user.id);
  res.json({
    feedUrls: user.feedUrls,
    subscribeUrl: `${req.protocol}://${req.get('host')}/api/availability/feed/${user.feedToken}.ics`
  });
});

app.post('/api/availability/sources', (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ error: 'Not authenticated' });
  }

  const { url, name } = req.body;
  if (!url) {
    return res.status(400).json({ error: 'url is required' });
  }

  const user = users.get(req.user.id);
  user.feedUrls.push({ url, name: name || url });
  logger.info('Added ICS feed source', { userId: user.id, url });
  res.json({ feedUrls: user.feedUrls });
});

app.delete('/api/availability/sources/:index', (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ error: 'Not authenticated' });
  }

  const user = users.get(req.user.id);
  const index = Number(req.params.index);
  if (Number.isNaN(index) || index < 0 || index >= user.feedUrls.length) {
    return res.status(404).json({ error: 'Feed source not found' });
  }

  user.feedUrls.splice(index, 1);
  res.json({ feedUrls: user.feedUrls });
});

// Merged availability as JSON (for the frontend dashboard).
app.get('/api/availability/merged', async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ error: 'Not authenticated' });
  }

  try {
    const user = users.get(req.user.id);
    const [googleBlocks, feedBlocks] = await Promise.all([
      getGoogleBlocksForUser(user),
      getFeedBlocksForUser(user)
    ]);

    const merged = mergeAvailability([...googleBlocks, ...feedBlocks]);
    res.json({ blocks: merged });
  } catch (error) {
    logger.error('Failed to compute merged availability', { error: error.message });
    res.status(500).json({ error: 'Failed to compute merged availability' });
  }
});

// Public, token-authenticated .ics feed - the URL Assignr/ArbiterSports/
// Apple Calendar subscribe to. No session/cookie auth here since external
// platforms poll this on their own schedule, not through a logged-in browser.
app.get('/api/availability/feed/:token.ics', async (req, res) => {
  const user = [...users.values()].find((u) => u.feedToken === req.params.token);

  if (!user) {
    return res.status(404).send('Feed not found');
  }

  try {
    const [googleBlocks, feedBlocks] = await Promise.all([
      getGoogleBlocksForUser(user),
      getFeedBlocksForUser(user)
    ]);

    const merged = mergeAvailability([...googleBlocks, ...feedBlocks]);
    const ics = blocksToICS(merged, {
      calendarName: `${user.name}'s Referee Availability`
    });

    res.set('Content-Type', 'text/calendar; charset=utf-8');
    res.send(ics);
  } catch (error) {
    logger.error('Failed to generate availability feed', { error: error.message });
    res.status(500).send('Failed to generate feed');
  }
});

// Sync route
app.post('/api/sync', async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ error: 'Not authenticated' });
  }

  try {
    // This is where you'd sync with Assignr
    // For now, just return success
    res.json({ 
      message: 'Sync completed',
      eventsSynced: 0 
    });
  } catch (error) {
    console.error('Error syncing:', error);
    res.status(500).json({ error: 'Sync failed' });
  }
});

// Auto-sync every 15 minutes (disabled for now)
// cron.schedule('*/15 * * * *', async () => {
//   console.log('Running auto-sync...');
// });

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log(`📱 Frontend should be at ${process.env.FRONTEND_URL}`);
  if (!process.env.GOOGLE_CLIENT_ID || process.env.GOOGLE_CLIENT_ID === 'your-client-id-here') {
    console.log('⚠️  WARNING: Google OAuth not configured. Set up credentials to enable authentication.');
  }
});