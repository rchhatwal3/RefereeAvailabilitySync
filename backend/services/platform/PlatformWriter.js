// Base class defining the PlatformWriter interface and the shared
// sync orchestration: launch browser -> login -> read current state ->
// diff against desired -> log intended changes -> (only if apply) write.
//
// Subclasses (ArbiterWriter, RefInsightWriter) implement the four
// platform-specific hooks: login, readCurrentBlocks, applyAdd, applyRemove.
//
// Safety posture (see README + MANUAL_TODOS.md):
//   - DRY-RUN IS THE DEFAULT. Nothing is written unless apply:true.
//   - Credentials come only from env vars, are never logged.
//   - Transparent automation only: no anti-bot timing tricks, no
//     fingerprint spoofing. If a platform blocks automation, that's a
//     signal to stop, not to evade.

import { chromium } from 'playwright';
import { diffAvailability } from './availabilityDiff.js';
import { logger } from '../../utils/logger.js';

export class PlatformWriter {
  /**
   * @param {object} opts
   * @param {boolean} [opts.apply=false] when false (default), dry-run: log intended changes only
   * @param {boolean} [opts.headless=true]
   */
  constructor({ apply = false, headless = true } = {}) {
    this.apply = apply;
    this.headless = headless;
    this.platform = 'base';
  }

  // --- Hooks for subclasses to implement -----------------------------------

  // Read credentials from env and perform the login flow on `page`.
  // Must not log or return credential values.
  async login(_page) {
    throw new Error(`${this.platform}: login() not implemented`);
  }

  // Return the platform's current busy intervals as AvailabilityBlock[].
  async readCurrentBlocks(_page) {
    throw new Error(`${this.platform}: readCurrentBlocks() not implemented`);
  }

  // Create one unavailability block on the platform.
  async applyAdd(_page, _block) {
    throw new Error(`${this.platform}: applyAdd() not implemented`);
  }

  // Remove one unavailability block from the platform.
  async applyRemove(_page, _block) {
    throw new Error(`${this.platform}: applyRemove() not implemented`);
  }

  // --- Shared orchestration ------------------------------------------------

  /**
   * @param {object[]} desiredBlocks merged AvailabilityBlock[] (busy intervals)
   * @returns {Promise<{diff: object, applied: boolean}>}
   */
  async sync(desiredBlocks) {
    logger.info('platform-writeback: starting', {
      platform: this.platform,
      mode: this.apply ? 'APPLY' : 'DRY-RUN',
      desiredCount: desiredBlocks.length
    });

    const browser = await chromium.launch({ headless: this.headless });
    try {
      const page = await browser.newPage();

      await this.login(page);
      const current = await this.readCurrentBlocks(page);

      const diff = diffAvailability(desiredBlocks, current);

      logger.info('platform-writeback: computed diff', {
        platform: this.platform,
        mode: this.apply ? 'APPLY' : 'DRY-RUN',
        currentCount: current.length,
        toAdd: diff.toAdd.map((b) => ({ start: b.start, end: b.end })),
        toRemove: diff.toRemove.map((b) => ({ start: b.start, end: b.end })),
        unchangedCount: diff.unchanged.length
      });

      if (!this.apply) {
        logger.info('platform-writeback: DRY-RUN, no changes applied', {
          platform: this.platform,
          wouldAdd: diff.toAdd.length,
          wouldRemove: diff.toRemove.length
        });
        return { diff, applied: false };
      }

      for (const block of diff.toAdd) {
        await this.applyAdd(page, block);
        logger.info('platform-writeback: applied add', {
          platform: this.platform,
          start: block.start,
          end: block.end
        });
      }
      for (const block of diff.toRemove) {
        await this.applyRemove(page, block);
        logger.info('platform-writeback: applied remove', {
          platform: this.platform,
          start: block.start,
          end: block.end
        });
      }

      logger.info('platform-writeback: apply complete', {
        platform: this.platform,
        added: diff.toAdd.length,
        removed: diff.toRemove.length
      });
      return { diff, applied: true };
    } finally {
      await browser.close();
    }
  }
}
