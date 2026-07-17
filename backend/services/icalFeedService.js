// Thin I/O wrapper: fetches an .ics feed URL (Assignr/ArbiterSports
// "subscribe" feeds, Apple Calendar CalDAV export, etc.) and hands the
// text off to the pure parseICS() function.

import axios from 'axios';
import { parseICS } from './icalParser.js';
import { logger } from '../utils/logger.js';

/**
 * @param {string} url the .ics feed URL to fetch
 * @param {string} [sourceName] label for the resulting blocks; defaults to the URL
 * @returns {Promise<object[]>} AvailabilityBlock[]
 */
export async function fetchICSFeed(url, sourceName) {
  const source = sourceName || `ical:${url}`;

  try {
    const response = await axios.get(url, { responseType: 'text' });
    return parseICS(response.data, source);
  } catch (error) {
    logger.error('Failed to fetch/parse ICS feed', {
      url,
      error: error.message
    });
    return [];
  }
}
