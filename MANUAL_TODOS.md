# Manual TODOs

Steps and decisions in the `feat/calendar-readout` branch that need a human
(they need real credentials, real accounts, or a product decision this
milestone deliberately didn't make).

## 1. Google OAuth credentials

`backend/.env` already contains a Google OAuth client ID/secret from earlier
work. It was **not** committed (a root `.gitignore` was added in this branch
specifically to stop that), but since it lives in plaintext on disk you
should treat it as compromised and rotate it if there's any chance it was
shared, screen-recorded, or backed up elsewhere:

1. Go to https://console.cloud.google.com/apis/credentials
2. Under the existing OAuth 2.0 Client ID, either regenerate the client
   secret or create a new client ID.
3. Add an authorized redirect URI matching `GOOGLE_REDIRECT_URI` in
   `backend/.env` (e.g. `http://localhost:3001/api/auth/google/callback`
   for local dev; add your production callback URL too).
4. Under "OAuth consent screen", make sure the Calendar readonly/full scope
   (`https://www.googleapis.com/auth/calendar` - already requested in
   `server.js`) is listed and the app is either in testing mode with your
   account added as a test user, or verified for production use.
5. Put the (possibly rotated) values into `backend/.env` (never into
   `backend/.env.example`, which only holds placeholders).

## 2. No write-back to ArbiterSports / RefInsight

This branch is read-out only, by design:

- **ArbiterSports** has no public write API. There's no supported way to
  push availability blocks into it programmatically.
- **RefInsight** appears to have no public API at all (read or write).
- **Assignr** does have a real API (`backend/services/assignr.js`, already
  in the repo, pre-dates this branch) and could theoretically accept
  writes, but wiring that up is out of scope for this milestone and isn't
  touched here.

Instead of unofficial scraping/write-back, this branch exposes a merged
`.ics` feed (`GET /api/availability/feed/:token.ics`) that a referee can
paste into ArbiterSports'/Assignr's/Apple Calendar's own "subscribe to
external calendar" feature, wherever those platforms support it. That's the
supported integration path for reading external busy-time into those
systems. If a future milestone wants to explore actual write-back to
Assignr via its documented API, `backend/services/assignr.js` is the
existing (unwired) starting point.

## 3. Registering .ics feed sources (no UI yet)

The frontend wasn't touched in this branch. To add an Assignr/ArbiterSports
subscribe-feed URL or an Apple Calendar CalDAV export URL to a signed-in
user's merged availability, call the new API directly for now:

```
POST /api/availability/sources
{ "url": "https://example.com/feed.ics", "name": "Assignr" }
```

`GET /api/availability/sources` returns the configured feeds plus the
`subscribeUrl` (the token-authenticated `.ics` URL to hand to other
platforms). Wiring a settings-page UI for this is a follow-up, not part of
this milestone.

## 4. Feed token secrecy

`GET /api/availability/feed/:token.ics` is intentionally unauthenticated by
session (external platforms can't do an OAuth login dance to poll a feed),
and instead relies on the per-user `feedToken` (a random 32-hex-char value)
in the URL acting as a bearer secret. Treat that URL like a password -
anyone with it can see the referee's merged busy times. There's no token
rotation endpoint yet; add one before this goes to real users if that's a
concern.

## 5. Pre-existing scaffold left untouched

`backend/config/database.js` (Postgres), `backend/services/appleCalendar.js`
(CalDAV via `tsdav`), `backend/routes/calendar.js`, `backend/routes/sync.js`,
and `backend/middleware/auth.js` (empty stub files) already existed in the
repo before this branch and are not wired into `server.js`. They were left
alone per the "surgical changes" rule - flagging here rather than deleting,
since removing them wasn't requested. Note also that `pg`, `tsdav`, and
`passport-apple` appear in `backend/package-lock.json` but not in
`backend/package.json`'s `dependencies` - pre-existing inconsistency, not
introduced by this branch.
