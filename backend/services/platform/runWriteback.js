// CLI entry point for platform write-back.
//
// Usage:
//   node services/platform/runWriteback.js <platform> --input <blocks.json> [--apply]
//
//   <platform>        arbiter | refinsight
//   --input <file>    JSON file: array of AvailabilityBlock busy intervals
//                     (the merged desired state, e.g. exported from the
//                     read-out side). If omitted, an empty desired set is
//                     used (which in APPLY mode would remove everything -
//                     so it is refused unless --input is given).
//   --apply           actually perform writes. WITHOUT this flag the run is
//                     a DRY-RUN: intended changes are logged, nothing is
//                     written. Dry-run is the default on purpose.
//
// Credentials are read from env only (see .env.example). This automation is
// transparent - no anti-bot evasion. Automating these platforms may violate
// their Terms of Service and risks account lockout; dry-run first. See
// README.md and MANUAL_TODOS.md.

import { readFileSync } from 'node:fs';
import dotenv from 'dotenv';
import { ArbiterWriter } from './arbiter/ArbiterWriter.js';
import { RefInsightWriter } from './refinsight/RefInsightWriter.js';
import { logger } from '../../utils/logger.js';

dotenv.config();

const WRITERS = {
  arbiter: ArbiterWriter,
  refinsight: RefInsightWriter
};

function parseArgs(argv) {
  const args = { platform: argv[0], apply: false, input: null };
  for (let i = 1; i < argv.length; i++) {
    if (argv[i] === '--apply') args.apply = true;
    else if (argv[i] === '--input') args.input = argv[++i];
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const Writer = WRITERS[args.platform];

  if (!Writer) {
    logger.error('runWriteback: unknown platform', {
      platform: args.platform,
      valid: Object.keys(WRITERS)
    });
    process.exit(1);
  }

  if (!args.input) {
    logger.error(
      'runWriteback: --input <blocks.json> is required (refusing to run with an empty desired set)'
    );
    process.exit(1);
  }

  const desiredBlocks = JSON.parse(readFileSync(args.input, 'utf-8'));

  const writer = new Writer({ apply: args.apply });
  const { applied } = await writer.sync(desiredBlocks);

  logger.info('runWriteback: done', {
    platform: args.platform,
    applied,
    mode: args.apply ? 'APPLY' : 'DRY-RUN'
  });
}

main().catch((err) => {
  logger.error('runWriteback: failed', { error: err.message });
  process.exit(1);
});
