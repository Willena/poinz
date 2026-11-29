import {getItem, persistOnStateChange} from '../clientSettingsStore';
import {EVENT_ACTION_TYPES} from '../actions/eventActions';
import {LOCATION_CHANGED} from '../actions/commandActions';
import {DEFAULT_BACKLOG_WIDTH} from '../../components/dimensions';

import {
  BACKLOG_SIDEBAR_TOGGLED,
  MARKDOWN_TOGGLED,
  MATRIX_TOGGLED,
  NEW_USER_HINTS_HIDDEN,
  MATRIX_INCL_TRSH_TOGGLED,
  SIDEBAR_ACTIONLOG,
  SIDEBAR_TOGGLED,
  BACKLOG_WIDTH_SET,
  SIDE_PANEL_PATTERNS_SET,
  SIDE_PANEL_OPENED,
  SIDE_PANEL_CLOSED
} from '../actions/uiStateActions';
import {getActiveSeasonalEasterEgg} from '../../components/common/EasterEgg';
import type {SidebarKey} from '../actions/uiStateActions';
import type {AppAction} from '../types';

const HIDE_NEW_USER_HINTS = 'hideNewUserHints';
const MARKDOWN_ENABLED = 'markdownEnabled';
const BACKLOG_WIDTH = 'backlogWidth';

/**
 * A seasonal easter egg ("snowflakes" falling on the screen)
 */
export interface ActiveEasterEgg {
  id: string;
  iconLinks: string[];
}

export interface UiState {
  backlogShown: boolean;
  backlogWidth: number;
  sidebar: SidebarKey | undefined;
  matrixShown: boolean;
  applause: boolean;
  unseenError: boolean;
  newUserHintHidden: boolean;
  markdownEnabled: boolean;
  activeEasterEgg: ActiveEasterEgg | undefined;
  matrixIncludeTrashedStories: boolean;
  sidePanelLinkPatterns: string[]; // links matching one of these patterns are opened in the side panel
  sidePanelUrl: string | undefined; // the url currently displayed in the side panel. undefined if the panel is closed
  pathname?: string; // set as soon as the browser location changed the first time
}

export const uiInitialState: UiState = {
  backlogShown: false, // only relevant in mobile view. in desktop the backlog is always visible and not "toggleable"
  backlogWidth: parseInt(getItem(BACKLOG_WIDTH) || String(DEFAULT_BACKLOG_WIDTH), 10),
  sidebar: undefined,
  matrixShown: false,
  applause: false,
  unseenError: false,
  newUserHintHidden: getItem(HIDE_NEW_USER_HINTS) === 'true',
  markdownEnabled: getItem(MARKDOWN_ENABLED) === 'true',
  activeEasterEgg: getActiveSeasonalEasterEgg(new Date()), // will be either a easterEgg Season Spec or undefined
  matrixIncludeTrashedStories: false,
  sidePanelLinkPatterns: [],
  sidePanelUrl: undefined
};

persistOnStateChange(MARKDOWN_ENABLED, (state) => state.ui.markdownEnabled);
persistOnStateChange(HIDE_NEW_USER_HINTS, (state) => state.ui.newUserHintHidden);
persistOnStateChange(BACKLOG_WIDTH, (state) => state.ui.backlogWidth);

/**
 * @param state The "ui" portion of the redux state
 * @param action
 * @param ownUserId
 */
export default function uiReducer(
  state: UiState = uiInitialState,
  action: AppAction,
  ownUserId?: string
): UiState {
  switch (action.type) {
    case EVENT_ACTION_TYPES.joinedRoom: {
      if (action.ourJoin) {
        return {
          ...state,
          unseenError: false
        };
      } else {
        return state;
      }
    }

    case EVENT_ACTION_TYPES.leftRoom: {
      if (action.event.userId === ownUserId) {
        return {...uiInitialState, sidePanelLinkPatterns: state.sidePanelLinkPatterns};
      } else {
        return state;
      }
    }
    case EVENT_ACTION_TYPES.storySelected: {
      return {...state, applause: false};
    }
    case EVENT_ACTION_TYPES.consensusAchieved:
      return {...state, applause: true};
    case EVENT_ACTION_TYPES.newEstimationRoundStarted:
      return {...state, applause: false};

    //  ui only actions, triggered by the user. e.g. hide / show menues, etc.

    case SIDEBAR_TOGGLED: {
      if (state.sidebar === action.sidebarKey) {
        return {
          ...state,
          sidebar: undefined
        };
      } else {
        return {
          ...state,
          sidebar: action.sidebarKey,
          backlogShown: false,
          unseenError: action.sidebarKey === SIDEBAR_ACTIONLOG ? false : state.unseenError
        };
      }
    }

    case BACKLOG_WIDTH_SET: {
      return {
        ...state,
        backlogWidth: action.width
      };
    }

    case SIDE_PANEL_PATTERNS_SET: {
      return {...state, sidePanelLinkPatterns: action.patterns};
    }

    case SIDE_PANEL_OPENED: {
      return {...state, sidePanelUrl: action.url};
    }

    case SIDE_PANEL_CLOSED: {
      return {...state, sidePanelUrl: undefined};
    }

    case MATRIX_TOGGLED: {
      return {
        ...state,
        matrixShown: !state.matrixShown
      };
    }

    case MATRIX_INCL_TRSH_TOGGLED: {
      return {
        ...state,
        matrixIncludeTrashedStories: !state.matrixIncludeTrashedStories
      };
    }

    case BACKLOG_SIDEBAR_TOGGLED: {
      const showBacklog = !state.backlogShown;

      if (showBacklog) {
        return {...state, backlogShown: true, sidebar: undefined};
      } else {
        return {...state, backlogShown: false};
      }
    }

    case NEW_USER_HINTS_HIDDEN: {
      return {...state, newUserHintHidden: true};
    }
    case MARKDOWN_TOGGLED: {
      return {...state, markdownEnabled: !state.markdownEnabled};
    }
    case LOCATION_CHANGED: {
      return {...state, pathname: action.pathname};
    }

    case EVENT_ACTION_TYPES.commandRejected: {
      return {...state, unseenError: true};
    }
  }

  return state;
}
