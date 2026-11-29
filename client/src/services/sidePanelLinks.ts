/**
 * Decides whether a link should be opened in the side panel of the app (instead of a regular new tab).
 * The patterns are configured on the server (SIDE_PANEL_LINK_PATTERNS), see GET /api/config.
 *
 * A pattern is matched against the whole url (case-insensitive). "*" is a wildcard that matches any sequence of characters.
 * E.g. "https://jira.example.com/browse/*"
 */
export function matchesSidePanelPattern(url: string, patterns: string[]): boolean {
  return isHttpUrl(url) && patterns.some((pattern) => patternToRegExp(pattern).test(url));
}

/**
 * Only http(s) urls may be loaded into the side panel
 */
export function isHttpUrl(url: string): boolean {
  try {
    const {protocol} = new URL(url);
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
}

function patternToRegExp(pattern: string): RegExp {
  const source = pattern
    .split('*')
    .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
    .join('.*');
  return new RegExp(`^${source}$`, 'i');
}
