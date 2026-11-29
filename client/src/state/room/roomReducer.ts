import type {CardConfig, CardConfigItem} from '@poinz/shared';

import {EVENT_ACTION_TYPES, ROOM_STATE_FETCHED} from '../actions/eventActions';
import {storiesInitialState} from '../stories/storiesReducer';
import type {AppAction} from '../types';

/**
 * The "room" portion of the redux state (named "slice" to not clash with the shared "RoomState")
 */
export interface RoomSliceState {
  roomId: string | undefined;
  autoReveal: boolean;
  withConfidence: boolean;
  issueTrackingUrl: string | null | undefined;
  passwordProtected: boolean;
  cardConfig: {
    ordered: CardConfig;
    byValue: Record<number, CardConfigItem>;
  };
}

export const roomInitialState: RoomSliceState = {
  roomId: undefined,
  autoReveal: true,
  withConfidence: false,
  issueTrackingUrl: undefined,
  passwordProtected: false,
  cardConfig: {
    ordered: [],
    byValue: {}
  }
};

/**
 * @param state The "room" portion of the redux state
 * @param action
 * @param ownUserId
 */
export default function roomReducer(
  state: RoomSliceState = roomInitialState,
  action: AppAction,
  ownUserId?: string
): RoomSliceState {
  switch (action.type) {
    case ROOM_STATE_FETCHED: {
      return {
        ...state,
        autoReveal: action.room.autoReveal,
        withConfidence: action.room.withConfidence,
        issueTrackingUrl: action.room.issueTrackingUrl,
        passwordProtected: action.room.passwordProtected,
        cardConfig: {
          ordered: action.room.cardConfig,
          byValue: indexCcByValue(action.room.cardConfig)
        }
      };
    }

    case EVENT_ACTION_TYPES.joinedRoom: {
      if (action.ourJoin) {
        return {
          ...state,
          roomId: action.event.roomId,
          autoReveal: action.event.payload.autoReveal,
          withConfidence: action.event.payload.withConfidence,
          issueTrackingUrl: action.event.payload.issueTrackingUrl,
          passwordProtected: action.event.payload.passwordProtected,
          cardConfig: {
            ordered: action.event.payload.cardConfig,
            byValue: indexCcByValue(action.event.payload.cardConfig)
          }
        };
      } else {
        return state;
      }
    }

    case EVENT_ACTION_TYPES.leftRoom: {
      if (action.event.userId === ownUserId) {
        return {...roomInitialState};
      } else {
        return state;
      }
    }

    case EVENT_ACTION_TYPES.kicked: {
      if (action.event.payload.userId === ownUserId) {
        // Oddity: the initial state of the "stories" portion is used as room state (looks like a copy&paste bug). Behavior kept as is.
        return {...storiesInitialState} as unknown as RoomSliceState;
      } else {
        return state;
      }
    }

    case EVENT_ACTION_TYPES.cardConfigSet:
      return {
        ...state,
        cardConfig: {
          ordered: action.event.payload.cardConfig,
          byValue: indexCcByValue(action.event.payload.cardConfig)
        }
      };

    case EVENT_ACTION_TYPES.roomConfigSet:
      return {
        ...state,
        autoReveal: !!action.event.payload.autoReveal,
        withConfidence: !!action.event.payload.withConfidence,
        issueTrackingUrl: action.event.payload.issueTrackingUrl
          ? action.event.payload.issueTrackingUrl
          : undefined
      };
    case EVENT_ACTION_TYPES.passwordSet:
      return {
        ...state,
        passwordProtected: true
      };
    case EVENT_ACTION_TYPES.passwordCleared:
      return {
        ...state,
        passwordProtected: false
      };
  }

  return state;
}

const indexCcByValue = (cardConfigArray: CardConfig): Record<number, CardConfigItem> =>
  cardConfigArray.reduce<Record<number, CardConfigItem>>((result, currentCC) => {
    result[currentCC.value] = currentCC;
    return result;
  }, {});
