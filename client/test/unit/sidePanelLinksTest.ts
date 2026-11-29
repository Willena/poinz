import {isHttpUrl, matchesSidePanelPattern} from '../../src/services/sidePanelLinks';

const PATTERNS = ['https://jira.example.com/browse/*', 'https://github.com/myorg/*/issues/*'];

test('matches urls with wildcard patterns', () => {
  expect(matchesSidePanelPattern('https://jira.example.com/browse/ABC-123', PATTERNS)).toBe(true);
  expect(matchesSidePanelPattern('https://github.com/myorg/repo/issues/42', PATTERNS)).toBe(true);
});

test('is case-insensitive', () => {
  expect(matchesSidePanelPattern('HTTPS://JIRA.example.com/browse/abc-1', PATTERNS)).toBe(true);
});

test('does not match other urls', () => {
  expect(matchesSidePanelPattern('https://jira.example.com/secure/Dashboard', PATTERNS)).toBe(
    false
  );
  expect(matchesSidePanelPattern('https://github.com/otherorg/repo/issues/42', PATTERNS)).toBe(
    false
  );
  expect(matchesSidePanelPattern('http://jira.example.com/browse/ABC-1', PATTERNS)).toBe(false);
});

test('url must match completely, and regex characters in patterns are literal', () => {
  expect(
    matchesSidePanelPattern('https://evil.com/?https://jira.example.com/browse/A', PATTERNS)
  ).toBe(false);
  expect(matchesSidePanelPattern('https://jiraXexample.com/browse/A', PATTERNS)).toBe(false);
});

test('nothing matches without patterns', () => {
  expect(matchesSidePanelPattern('https://jira.example.com/browse/ABC-123', [])).toBe(false);
});

test('only http(s) urls are accepted', () => {
  expect(matchesSidePanelPattern('javascript:alert(1)', ['*'])).toBe(false);
  expect(isHttpUrl('https://example.com')).toBe(true);
  expect(isHttpUrl('mailto:a@b.c')).toBe(false);
  expect(isHttpUrl('not a url')).toBe(false);
});
