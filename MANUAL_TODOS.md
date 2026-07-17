# Manual TODOs

Steps only the owner can do — they need real accounts, real credentials, the
real logged-in DOM, or a product decision the build deliberately didn't make.
Part A came from the calendar read-out work (PR #1); Part B from the platform
write-back work (PR #2).

---

# Part A — Calendar read-out

## A1. Google OAuth credentials

`backend/.env` already contains a Google OAuth client ID/secret from earlier
work. It was **not** committed (a root `.gitignore` was added specifically to
stop that), but since it lives in plaintext on disk you should treat it as
compromised and rotate it if there's any chance it was shared, screen-recorded,
or backed up elsewhere:

1. Go to https://console.cloud.google.com/apis/credentials
2. Under the existing OAuth 2.0 Client ID, either regenerate the client secret
   or create a new client ID.
3. Add an authorized redirect URI matching `GOOGLE_REDIRECT_URI` in
   `backend/.env` (e.g. `http://localhost:3001/api/auth/google/callback` for
   local dev; add your production callback URL too).
4. Under "OAuth consent screen", make sure the Calendar readonly/full scope
   (`https://www.googleapis.com/auth/calendar` - already requested in
   `server.js`) is listed and the app is either in testing mode with your
   account added as a test user, or verified for production use.
5. Put the (possibly rotated) values into `backend/.env` (never into
   `backend/.env.example`, which only holds placeholders).

## A2. Read-out is separate from write-back

The read-out side exposes a merged `.ics` feed
(`GET /api/availability/feed/:token.ics`) that a referee can paste into
ArbiterSports'/Assignr's/Apple Calendar's own "subscribe to external calendar"
feature. **Assignr** does have a real API (`backend/services/assignr.js`,
pre-dates this work) and could theoretically accept writes; wiring that up is
out of scope. Actual browser write-back to ArbiterSports/RefInsight lives in
Part B.

## A3. Registering .ics feed sources (no UI yet)

The frontend wasn't touched. To add an Assignr/ArbiterSports subscribe-feed URL
or an Apple Calendar CalDAV export URL to a signed-in user's merged
availability, call the new API directly for now:

```
POST /api/availability/sources
{ "url": "https://example.com/feed.ics", "name": "Assignr" }
```

`GET /api/availability/sources` returns the configured feeds plus the
`subscribeUrl` (the token-authenticated `.ics` URL to hand to other platforms).
A settings-page UI is a follow-up.

## A4. Feed token secrecy

`GET /api/availability/feed/:token.ics` is intentionally unauthenticated by
session (external platforms can't do an OAuth login to poll a feed) and relies
on the per-user `feedToken` (a random 32-hex-char value) in the URL as a bearer
secret. Treat that URL like a password. There's no token rotation endpoint yet;
add one before real users if that's a concern.

## A5. Pre-existing scaffold left untouched

`backend/config/database.js` (Postgres), `backend/services/appleCalendar.js`
(CalDAV via `tsdav`), `backend/routes/calendar.js`, `backend/routes/sync.js`,
and `backend/middleware/auth.js` (empty stub files) existed before this work
and are not wired into `server.js`. Left alone per the "surgical changes" rule.
Note also that `pg`, `tsdav`, and `passport-apple` appear in
`backend/package-lock.json` but not in `backend/package.json`'s `dependencies` -
pre-existing inconsistency.

---

# Part B — Platform write-back (ArbiterSports + RefInsight)

## ⚠️ Read the warning first

Automating ArbiterSports / RefInsight through a browser **may violate their
Terms of Service** and risks account lockout. This tooling is for your own
account and data only, uses transparent automation (no evasion), and
**defaults to dry-run**. Always dry-run and read the logged diff before you
`--apply`. Full warning in [README.md](./README.md).

## B1. Credentials (env vars only)

The writers read credentials from environment variables and never store or log
the values. Put them in `backend/.env` (git-ignored — never commit it).
Placeholders are in `backend/.env.example`:

```
ARBITER_USERNAME=
ARBITER_PASSWORD=
REFINSIGHT_USERNAME=
REFINSIGHT_PASSWORD=
```

## B2. Calibrate the DOM selectors (required — nothing works until you do)

The selectors were written **without access to a real logged-in account**, so
they are best-effort guesses. Every guessed selector is marked `// TODO-VERIFY`
and they are centralized in one file per platform:

- ArbiterSports: `backend/services/platform/arbiter/selectors.js`
- RefInsight: `backend/services/platform/refinsight/selectors.js`

### How to capture the real selectors

For each platform, log into your own account in Chrome, then:

1. **Login page** — right-click the username field → Inspect. Note a stable
   selector (prefer `id` or `name`, e.g. `input#email`). Repeat for the
   password field and the submit button. Also copy the login page URL.
2. **Availability/calendar page** — navigate to where you set unavailability.
   Copy that page's URL.
3. **An existing unavailability block** — Inspect one block already on your
   calendar. Find the element that repeats once per block, and the attributes
   holding its start/end datetimes (the code expects ISO datetimes in
   `blockStartAttr` / `blockEndAttr`).
4. **Add / save / remove controls** — Inspect the "add unavailability" button,
   the start/end inputs in the add form, the save button, and the per-block
   remove button.
5. Paste each real value into the matching field in that platform's
   `selectors.js`, replacing the guess, and delete the `// TODO-VERIFY` comment
   once verified. If a platform stores **available** windows rather than
   **unavailable** blocks, the read/add/remove mapping in the corresponding
   `*Writer.js` will also need inverting.

### Selectors that currently need calibration

**ArbiterSports** (`arbiter/selectors.js`): `loginUrl`, `availabilityUrl`,
`login.usernameInput`, `login.passwordInput`, `login.submitButton`,
`availability.blockItem`, `availability.blockStartAttr`,
`availability.blockEndAttr`, `availability.addBlockButton`,
`availability.startDateInput`, `availability.endDateInput`,
`availability.saveBlockButton`, `availability.removeBlockButton`.

**RefInsight** (`refinsight/selectors.js`): same field list — **plus** the
platform identity itself (see B4).

## B3. First safe dry-run

Once credentials and selectors are in place:

```bash
cd backend
npm ci
npx playwright install chromium

# Provide the desired busy intervals as a JSON array of AvailabilityBlocks.
node services/platform/runWriteback.js arbiter --input desired-blocks.json
```

This logs the computed diff (`toAdd` / `toRemove` / `unchanged`) and writes
**nothing** (dry-run is default). Confirm the diff, then re-run with `--apply`.
The diff is idempotent — re-running after a successful apply shows an empty
diff.

## B4. RefInsight is unconfirmed — verify the platform before trusting it

"RefInsight" could not be confirmed as a specific, reachable web application at
build time. `RefInsightWriter` and its `selectors.js` are **structural
assumptions**: a conventional username/password login plus a calendar
availability page, mirroring ArbiterSports. The `loginUrl`/`availabilityUrl`
domain (`app.refinsight.com`) is a **guess** and may be wrong.

Before using the RefInsight adapter:

1. Confirm the actual product and its real URL.
2. If it differs structurally (SSO login, an API you should use instead, or an
   "available windows" model), the adapter needs revisiting.
3. If RefInsight has a supported API or export, prefer that over browser
   automation.

## B5. CI note

The GitHub Actions job runs only the pure-function unit tests and sets
`PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1`, so `npm ci` does not download Chromium.
Browsers install only when you run the scraper locally
(`npx playwright install chromium`). No live logins in tests or CI — only the
diff logic is tested, with fixtures.
