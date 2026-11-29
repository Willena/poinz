import {
  BACKLOG_SIDEBAR_TOGGLED,
  SIDEBAR_SETTINGS,
  SIDEBAR_ACTIONLOG,
  SIDEBAR_HELP,
  toggleBacklogSidebar,
  toggleSidebar,
  openSidePanel,
  closeSidePanel,
  SIDE_PANEL_PATTERNS_SET
} from '../../src/state/actions/uiStateActions';
import initialState from '../../src/state/initialState';
import rootReducer from '../../src/state/rootReducer';

test(BACKLOG_SIDEBAR_TOGGLED, () => {
  const startingState = initialState();

  // settings is currently shown, when backlog is openend, hide settings
  startingState.ui = {...startingState.ui, sidebar: SIDEBAR_SETTINGS};
  let modifiedState = rootReducer(startingState, toggleBacklogSidebar());
  expect(modifiedState.ui.backlogShown).toBe(true);
  expect(modifiedState.ui.sidebar).toBeFalsy();

  modifiedState = rootReducer(modifiedState, toggleBacklogSidebar());
  expect(modifiedState.ui.backlogShown).toBe(false);
  expect(modifiedState.ui.sidebar).toBeFalsy(); // still false
});

test('toggle sidebar', () => {
  let modifiedState = initialState();

  modifiedState.ui.unseenError = true;

  modifiedState = rootReducer(modifiedState, toggleSidebar(SIDEBAR_SETTINGS));
  expect(modifiedState.ui.sidebar).toBe(SIDEBAR_SETTINGS);
  expect(modifiedState.ui.unseenError).toBe(true);

  modifiedState.ui.backlogShown = true;

  modifiedState = rootReducer(modifiedState, toggleSidebar(SIDEBAR_HELP));
  expect(modifiedState.ui.sidebar).toBe(SIDEBAR_HELP);
  expect(modifiedState.ui.unseenError).toBe(true);
  expect(modifiedState.ui.backlogShown).toBe(false);

  modifiedState = rootReducer(modifiedState, toggleSidebar(SIDEBAR_ACTIONLOG));
  expect(modifiedState.ui.sidebar).toBe(SIDEBAR_ACTIONLOG);
  expect(modifiedState.ui.unseenError).toBe(false);

  modifiedState = rootReducer(modifiedState, toggleSidebar(SIDEBAR_ACTIONLOG));
  expect(modifiedState.ui.sidebar).toBeUndefined();
});

test('side panel can be opened and closed', () => {
  let modifiedState = rootReducer(initialState(), {
    type: SIDE_PANEL_PATTERNS_SET,
    patterns: ['https://jira.example.com/*']
  });
  expect(modifiedState.ui.sidePanelLinkPatterns).toEqual(['https://jira.example.com/*']);
  expect(modifiedState.ui.sidePanelUrl).toBeUndefined();

  modifiedState = rootReducer(modifiedState, openSidePanel('https://jira.example.com/browse/A-1'));
  expect(modifiedState.ui.sidePanelUrl).toBe('https://jira.example.com/browse/A-1');

  modifiedState = rootReducer(modifiedState, closeSidePanel());
  expect(modifiedState.ui.sidePanelUrl).toBeUndefined();
  expect(modifiedState.ui.sidePanelLinkPatterns).toEqual(['https://jira.example.com/*']);
});
