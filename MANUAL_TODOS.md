# Manual TODOs — Platform write-back (`feat/platform-writeback`)

Steps only the owner can do, because they need the real accounts, real
credentials, and the real logged-in DOM — none of which were available at
build time.

> Note: PR #1 (`feat/calendar-readout`) also adds a `MANUAL_TODOS.md`. When
> both branches merge to `main`, expect a merge conflict on this file and
> reconcile by keeping both sections.

## ⚠️ Read the warning first

Automating ArbiterSports / RefInsight through a browser **may violate their
Terms of Service** and risks account lockout. This tooling is for your own
account and data only, uses transparent automation (no evasion), and
**defaults to dry-run**. Always dry-run and read the logged diff before you
`--apply`. Full warning in [README.md](./README.md).

## 1. Credentials (env vars only)

The writers read credentials from environment variables and never store or
log the values. Put them in `backend/.env` (which is git-ignored — never
commit it). Placeholders are in `backend/.env.example`:

```
ARBITER_USERNAME=
ARBITER_PASSWORD=
REFINSIGHT_USERNAME=
REFINSIGHT_PASSWORD=
```

## 2. Calibrate the DOM selectors (required — nothing works until you do)

The selectors were written **without access to a real logged-in account**,
so they are best-effort guesses. Every guessed selector is marked
`// TODO-VERIFY` and they are all centralized in one file per platform:

- ArbiterSports: `backend/services/platform/arbiter/selectors.js`
- RefInsight: `backend/services/platform/refinsight/selectors.js`

### How to capture the real selectors

For each platform, log into your own account in Chrome, then:

1. **Login page** — right-click the username field → Inspect. Note a stable
   selector (prefer `id` or `name`, e.g. `input#email`). Repeat for the
   password field and the submit button. Also copy the login page URL.
2. **Availability/calendar page** — navigate to where you set
   unavailability. Copy that page's URL.
3. **An existing unavailability block** — Inspect one block already on your
   calendar. Find the element that repeats once per block, and the
   attributes holding its start/end datetimes (the code expects ISO
   datetimes in `blockStartAttr` / `blockEndAttr`; adjust the attribute
   names, and if the site stores times differently, see step 5).
4. **Add / save / remove controls** — Inspect the "add unavailability"
   button, the start/end inputs in the add form, the save button, and the
   per-block remove button.
5. Paste each real value into the matching field in that platform's
   `selectors.js`, replacing the guess, and delete the `// TODO-VERIFY`
   comment once verified. If a platform stores **available** windows rather
   than **unavailable** blocks, the read/add/remove mapping in the
   corresponding `*Writer.js` will also need inverting — flag this back if
   so.

### Selectors that currently need calibration

**ArbiterSports** (`arbiter/selectors.js`): `loginUrl`, `availabilityUrl`,
`login.usernameInput`, `login.passwordInput`, `login.submitButton`,
`availability.blockItem`, `availability.blockStartAttr`,
`availability.blockEndAttr`, `availability.addBlockButton`,
`availability.startDateInput`, `availability.endDateInput`,
`availability.saveBlockButton`, `availability.removeBlockButton`.

**RefInsight** (`refinsight/selectors.js`): same field list — **plus** the
platform identity itself (see §4).

## 3. First safe dry-run

Once credentials and selectors are in place:

```bash
cd backend
npm ci
npx playwright install chromium

# Provide the desired busy intervals as a JSON array of AvailabilityBlocks.
# (Export these from the read-out side, or hand-write a small file to test.)
# Example desired-blocks.json:
#   [{ "source": "google", "title": "Unavailable",
#      "start": "2026-08-01T09:00:00Z", "end": "2026-08-01T12:00:00Z" }]

node services/platform/runWriteback.js arbiter --input desired-blocks.json
```

This logs the computed diff (`toAdd` / `toRemove` / `unchanged`) and writes
**nothing** (dry-run is default). Read the logged `toAdd`/`toRemove` and
confirm they match what you expect. Only then re-run with `--apply` to
perform the writes. Because the diff is idempotent, re-running after a
successful apply should show an empty diff.

## 4. RefInsight is unconfirmed — verify the platform before trusting it

"RefInsight" could not be confirmed as a specific, reachable web
application at build time. `RefInsightWriter` and its `selectors.js` are
therefore **structural assumptions**: a conventional username/password
login plus a calendar availability page, mirroring the ArbiterSports
adapter. The `loginUrl`/`availabilityUrl` domain (`app.refinsight.com`) is a
**guess** and may be wrong.

Before using the RefInsight adapter:

1. Confirm the actual product and its real URL.
2. If it differs structurally (SSO login, an API you should use instead, or
   an "available windows" rather than "unavailable blocks" model), the
   adapter needs revisiting — don't assume the ArbiterSports shape transfers.
3. If RefInsight turns out to have a supported API or export, prefer that
   over browser automation.

## 5. CI note

The GitHub Actions job (`.github/workflows/backend-tests.yml`) runs only the
pure-function unit tests and sets `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1`, so
`npm ci` does not download Chromium. Browsers are installed only when you
run the scraper locally (`npx playwright install chromium`). There are **no
live logins in tests or CI** — only the diff logic is tested, with fixtures.
