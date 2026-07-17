# RefereeAvailabilitySync

Syncs a referee's busy time between their personal calendars and the
assigning platforms they work with.

- **Read-out direction** (see PR #1, `feat/calendar-readout`): ingests
  bookings from Google Calendar and `.ics` feeds, merges them into busy
  intervals, and emits a subscribable `.ics` feed.
- **Write-back direction** (this branch, `feat/platform-writeback`): pushes
  merged unavailability blocks *into* ArbiterSports and RefInsight via
  browser automation, because those platforms have no public write API.

## ⚠️ WARNING: platform write-back automates third-party sites

The write-back feature (`backend/services/platform/`) drives ArbiterSports
and RefInsight through a real browser (Playwright) and logs in as you.

- **This may violate those platforms' Terms of Service** and could get your
  account rate-limited, suspended, or locked out. You are responsible for
  checking their ToS before using it.
- It is intended for use against **your own account and your own data only.**
- The automation is **transparent** — it does not spoof fingerprints, add
  randomized "human" timing, or otherwise try to evade bot detection. If a
  platform blocks it, that is a signal to stop, not to work around.
- **DRY-RUN IS THE DEFAULT.** The writer logs the changes it *would* make
  and applies nothing unless you pass `--apply`. Always dry-run first and
  read the logged diff before applying.
- The DOM selectors ship as **unverified best-effort guesses** (marked
  `// TODO-VERIFY`). You must calibrate them against your logged-in pages
  first — see [MANUAL_TODOS.md](./MANUAL_TODOS.md).

Credentials are read from environment variables only (never hardcoded,
never committed, never logged). See `backend/.env.example`.

## Getting Started

### Prerequisites

- Node.js 20+ and npm (CI runs Node 20; see `.github/workflows/backend-tests.yml`)
- A Google Cloud project with OAuth 2.0 credentials, only if using the
  calendar read-out feature (see `MANUAL_TODOS.md` A1)
- Your own ArbiterSports and/or RefInsight account, only if using platform
  write-back with `--apply` (dry-run needs no external login)
- Playwright's Chromium browser — only needed to actually run the write-back
  scraper against a real site, not to run the unit tests

### Installation

```bash
cd backend
npm ci
```

### Configuration

```bash
cd backend
cp .env.example .env
# then fill in GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET / ASSIGNR_API_TOKEN /
# ARBITER_USERNAME / ARBITER_PASSWORD / REFINSIGHT_USERNAME / REFINSIGHT_PASSWORD
# as needed for the features you're using - see MANUAL_TODOS.md for how to
# obtain each value. Never commit `.env`; only `.env.example` is tracked.
```

### Running it

Start the calendar read-out server (serves the merged `.ics` feed):

```bash
cd backend
npm start        # equivalent to: npm run dev
```

See "Running write-back" below for the separate platform write-back script.

## Running write-back

```bash
cd backend
npm ci
npx playwright install chromium   # only needed for real runs, not for tests

# DRY-RUN (default): logs intended changes, writes nothing
node services/platform/runWriteback.js arbiter --input desired-blocks.json

# APPLY: actually performs the writes
node services/platform/runWriteback.js arbiter --input desired-blocks.json --apply
```

## Tests

```bash
cd backend
npm test        # pure-function unit tests (diff logic); no browser, no login
```
