// ArbiterWriter: writes referee unavailability blocks into ArbiterSports
// via Playwright browser automation, because ArbiterSports has no public
// write API.
//
// This runs against the OWNER'S OWN account and OWN data. Credentials come
// only from env (ARBITER_USERNAME / ARBITER_PASSWORD) and are never logged.
//
// The DOM selectors live in ./selectors.js and are best-effort / unverified
// (every one marked // TODO-VERIFY). Until the owner calibrates them, expect
// login/read/write steps to fail against the real site - run in DRY-RUN
// (the default) first. See MANUAL_TODOS.md.

import { PlatformWriter } from '../PlatformWriter.js';
import { createAvailabilityBlock } from '../../../models/availabilityBlock.js';
import { arbiterSelectors as S } from './selectors.js';
import { logger } from '../../../utils/logger.js';

export class ArbiterWriter extends PlatformWriter {
  constructor(opts) {
    super(opts);
    this.platform = 'arbiter';
  }

  async login(page) {
    const username = process.env.ARBITER_USERNAME;
    const password = process.env.ARBITER_PASSWORD;

    if (!username || !password) {
      throw new Error(
        'ArbiterWriter: ARBITER_USERNAME and ARBITER_PASSWORD env vars are required'
      );
    }

    // Do not log the credential values - only that login is being attempted.
    logger.info('arbiter: logging in', { hasCredentials: true });

    await page.goto(S.loginUrl); // TODO-VERIFY url
    await page.fill(S.login.usernameInput, username);
    await page.fill(S.login.passwordInput, password);
    await page.click(S.login.submitButton);
    await page.waitForLoadState('networkidle');
  }

  async readCurrentBlocks(page) {
    await page.goto(S.availabilityUrl); // TODO-VERIFY url
    await page.waitForLoadState('networkidle');

    const raw = await page.$$eval(
      S.availability.blockItem,
      (nodes, attrs) =>
        nodes.map((n) => ({
          start: n.getAttribute(attrs.startAttr),
          end: n.getAttribute(attrs.endAttr)
        })),
      {
        startAttr: S.availability.blockStartAttr,
        endAttr: S.availability.blockEndAttr
      }
    );

    return raw
      .filter((r) => r.start && r.end)
      .map((r) =>
        createAvailabilityBlock({
          source: 'arbiter',
          title: 'Unavailable',
          start: r.start,
          end: r.end
        })
      );
  }

  async applyAdd(page, block) {
    await page.click(S.availability.addBlockButton);
    await page.fill(S.availability.startDateInput, block.start);
    await page.fill(S.availability.endDateInput, block.end);
    await page.click(S.availability.saveBlockButton);
    await page.waitForLoadState('networkidle');
  }

  async applyRemove(page, block) {
    // Locate the specific existing block by its start attribute, then click
    // its remove control. Selector shape is a guess - // TODO-VERIFY.
    const selector = `${S.availability.blockItem}[${S.availability.blockStartAttr}="${block.start}"] ${S.availability.removeBlockButton}`;
    await page.click(selector);
    await page.waitForLoadState('networkidle');
  }
}
