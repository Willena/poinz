import {parseChangelogMdItem} from './parseChangelogMdItem';
import type {ChangelogItem} from './parseChangelogMdItem';
import path from 'path';
import fs from 'fs';

/**
 * Reads our CHANGELOG.md (on repo root level) and parses it.
 * This is used during the webpack build. The array of changelog "items" is made available to the React app via DefinePlugin...
 * The React app can render it (on the landing page, in the help menu)
 *
 * @returns the parsed changelog items
 */
export function parseChangelogMd(): ChangelogItem[] {
  const markdownInput = fs
    .readFileSync(path.resolve(__dirname, '..', '..', 'CHANGELOG.md'), 'utf-8')
    .trim();
  const itemsPlain = markdownInput.split('###').filter((i) => !!i);
  return itemsPlain.map(parseChangelogMdItem);
}
