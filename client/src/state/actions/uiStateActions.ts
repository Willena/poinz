import type {Dispatch} from 'redux';

import {trackMatrixViewToggled} from '../../services/tracking';
import {getRoomId} from '../room/roomSelectors';
import {getActiveStories} from '../stories/storiesSelectors';
import {SET_AUTHENTICATED_USER} from '../joining/joiningReducer';
import {
  getJoinRoomId,
  getPendingJoinCommandId,
  hasJoinFailedAuth
} from '../joining/joiningSelectors';
import {joinIfReady} from './commandActions';
import {getCurrentUser} from '../../services/restApi/whoAmIService';
import {getClientConfig} from '../../services/restApi/configService';
import type {AppThunk} from '../types';

/* TYPES */
export const STORY_EDIT_MODE_ENTERED = 'STORY_EDIT_MODE_ENTERED';
export const STORY_EDIT_MODE_CANCELLED = 'STORY_EDIT_MODE_CANCELLED';
export const NEW_USER_HINTS_HIDDEN = 'NEW_USER_HINTS_HIDDEN';
export const BACKLOG_SIDEBAR_TOGGLED = 'BACKLOG_SIDEBAR_TOGGLED'; // toggles the visibility of the story backlog
export const BACKLOG_WIDTH_SET = 'BACKLOG_WIDTH_SET'; // sets the width of the backlog sidebar
export const SIDEBAR_TOGGLED = 'SIDEBAR_TOGGLED'; // toggles the visibility of the righthand sidebar (could be either settings, action log or help)
export const MARKDOWN_TOGGLED = 'MARKDOWN_TOGGLED'; // toggles the rendering of the story description as markdown
export const MATRIX_TOGGLED = 'MATRIX_TOGGLED';
export const MATRIX_INCL_TRSH_TOGGLED = 'MATRIX_INCL_TRSH_TOGGLED'; // toggles whether trashed stories should be displayed in matrix view
export const SIDE_PANEL_PATTERNS_SET = 'SIDE_PANEL_PATTERNS_SET'; // the url patterns (from the server config) for which links are opened in the side panel
export const SIDE_PANEL_OPENED = 'SIDE_PANEL_OPENED'; // opens a url in the side panel
export const SIDE_PANEL_CLOSED = 'SIDE_PANEL_CLOSED';

export const SIDEBAR_HELP = 'HELP';
export const SIDEBAR_SETTINGS = 'SETTINGS';
export const SIDEBAR_ACTIONLOG = 'ACTIONLOG';

/**
 * The keys of the sidebars on the right hand side
 */
export type SidebarKey = typeof SIDEBAR_HELP | typeof SIDEBAR_SETTINGS | typeof SIDEBAR_ACTIONLOG;

export interface BacklogSidebarToggledAction {
  type: typeof BACKLOG_SIDEBAR_TOGGLED;
}
export interface BacklogWidthSetAction {
  type: typeof BACKLOG_WIDTH_SET;
  width: number;
}
export interface StoryEditModeEnteredAction {
  type: typeof STORY_EDIT_MODE_ENTERED;
  storyId: string;
}
export interface StoryEditModeCancelledAction {
  type: typeof STORY_EDIT_MODE_CANCELLED;
  storyId: string;
}
export interface NewUserHintsHiddenAction {
  type: typeof NEW_USER_HINTS_HIDDEN;
}
export interface SidebarToggledAction {
  type: typeof SIDEBAR_TOGGLED;
  sidebarKey: SidebarKey;
}
export interface MarkdownToggledAction {
  type: typeof MARKDOWN_TOGGLED;
}
export interface MatrixToggledAction {
  type: typeof MATRIX_TOGGLED;
}
export interface MatrixInclTrshToggledAction {
  type: typeof MATRIX_INCL_TRSH_TOGGLED;
}
export interface SidePanelPatternsSetAction {
  type: typeof SIDE_PANEL_PATTERNS_SET;
  patterns: string[];
}
export interface SidePanelOpenedAction {
  type: typeof SIDE_PANEL_OPENED;
  url: string;
}
export interface SidePanelClosedAction {
  type: typeof SIDE_PANEL_CLOSED;
}

/**
 * All actions that only concern the ui state
 */
export type UiAction =
  | BacklogSidebarToggledAction
  | BacklogWidthSetAction
  | StoryEditModeEnteredAction
  | StoryEditModeCancelledAction
  | NewUserHintsHiddenAction
  | SidebarToggledAction
  | MarkdownToggledAction
  | MatrixToggledAction
  | MatrixInclTrshToggledAction
  | SidePanelPatternsSetAction
  | SidePanelOpenedAction
  | SidePanelClosedAction;

/* ACTION CREATORS */

/**
 * in mobile view, the backlog on the let hand side is toggleable. ("hamburger icon")
 */
export const toggleBacklogSidebar = (): BacklogSidebarToggledAction => ({
  type: BACKLOG_SIDEBAR_TOGGLED
});
export const setBacklogWidth = (width: number): BacklogWidthSetAction => ({
  type: BACKLOG_WIDTH_SET,
  width
});

/**
 * Enter "edit mode" for a story. Display the edit form instead of text+description.
 * This needs to be on the redux state, we only want to disable edit mode if "storyChanged" event is received.
 */
export const editStory = (storyId: string): StoryEditModeEnteredAction => ({
  type: STORY_EDIT_MODE_ENTERED,
  storyId
});
export const cancelEditStory = (storyId: string): StoryEditModeCancelledAction => ({
  type: STORY_EDIT_MODE_CANCELLED,
  storyId
});

/**
 * set the frontend language
 */
export const hideNewUserHints = (): NewUserHintsHiddenAction => ({type: NEW_USER_HINTS_HIDDEN});
export const toggleSidebar = (sidebarKey: SidebarKey): SidebarToggledAction => ({
  type: SIDEBAR_TOGGLED,
  sidebarKey
});
export const toggleMarkdownEnabled = (): MarkdownToggledAction => ({type: MARKDOWN_TOGGLED});
export const toggleMatrixIncludeTrashed = (): MatrixInclTrshToggledAction => ({
  type: MATRIX_INCL_TRSH_TOGGLED
});
export const toggleMatrix = (): AppThunk => (dispatch, getState) => {
  const state = getState();
  const activeStories = getActiveStories(state);

  trackMatrixViewToggled({
    roomId: getRoomId(state),
    totalStories: activeStories.length
  });

  dispatch({
    type: MATRIX_TOGGLED
  });
};

export const openSidePanel = (url: string): SidePanelOpenedAction => ({
  type: SIDE_PANEL_OPENED,
  url
});
export const closeSidePanel = (): SidePanelClosedAction => ({type: SIDE_PANEL_CLOSED});

/**
 * Is a thunk (can be dispatched), but can also be invoked directly with a "dispatch" function.
 */
export const fetchClientConfig = async (
  dispatch: Dispatch<SidePanelPatternsSetAction>
): Promise<void> => {
  try {
    const config = await getClientConfig();
    dispatch({
      type: SIDE_PANEL_PATTERNS_SET,
      patterns: config.sidePanelLinkPatterns || []
    });
  } catch (err) {
    console.error('Could not fetch client config', err);
  }
};

/**
 * Is a thunk (can be dispatched), but can also be invoked directly with a "dispatch" function.
 */
export const fetchWhoAmI =
  (): AppThunk<Promise<void>> => async (dispatch, getState, sendCommand) => {
    try {
      const data = await getCurrentUser();
      if (data) {
        dispatch({
          type: SET_AUTHENTICATED_USER,
          username: data
        });

        // the user might have opened a room url before we knew who they are: continue the pending join.
        // If a joinRoom command is already on its way (username was already known from localStorage), do not send a second one:
        // it would overwrite the pending command id, and the response to our first join would no longer be recognized as "ourJoin".
        const state = getState();
        if (getJoinRoomId(state) && !getPendingJoinCommandId(state) && !hasJoinFailedAuth(state)) {
          joinIfReady({})(dispatch, getState, sendCommand);
        }
      }
    } catch (err) {
      console.error('Could not fetch authenticated user', err);
    }
  };
