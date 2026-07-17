// RefInsightWriter: writes referee unavailability blocks into RefInsight
// via Playwright browser automation.
//
// !! HIGH UNCERTAINTY - see selectors.js and MANUAL_TODOS.md !!
// RefInsight was not confirmed as a specific reachable platform at build
// time. This adapter is structural: it assumes a conventional
// username/password login plus a calendar availability page, mirroring
// ArbiterWriter. The owner must confirm the platform and calibrate selectors
// before this can work.
//
// Runs against the OWNER'S OWN account. Credentials come only from env
// (REFINSIGHT_USERNAME / REFINSIGHT_PASSWORD) and are never logged.

import { PlatformWriter } from '../PlatformWriter.js';
import { createAvailabilityBlock } from '../../../models/availabilityBlock.js';
import { refInsightSelectors as S } from './selectors.js';
import { logger } from '../../../utils/logger.js';

export class RefInsightWriter extends PlatformWriter {
  constructor(opts) {
    super(opts);
    this.platform = 'refinsight';
  }

  async login(page) {
    const username = process.env.REFINSIGHT_USERNAME;
    const password = process.env.REFINSIGHT_PASSWORD;

    if (!username || !password) {
      throw new Error(
        'RefInsightWriter: REFINSIGHT_USERNAME and REFINSIGHT_PASSWORD env vars are required'
      );
    }

    logger.info('refinsight: logging in', { hasCredentials: true });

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
          source: 'refinsight',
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
    const selector = `${S.availability.blockItem}[${S.availability.blockStartAttr}="${block.start}"] ${S.availability.removeBlockButton}`;
    await page.click(selector);
    await page.waitForLoadState('networkidle');
  }
}
