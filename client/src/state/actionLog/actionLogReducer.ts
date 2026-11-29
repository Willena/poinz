import {formatTime} from '../../services/timeUtil';
import uuid from '../../services/uuid';

import {EVENT_ACTION_TYPES} from '../actions/eventActions';
import {getMatchingCardConfig, getRoomId} from '../room/roomSelectors';
import {getStoryById} from '../stories/storiesSelectors';
import {getOwnUserId, getUsersById} from '../users/usersSelectors';
import {getPendingJoinCommandId} from '../joining/joiningSelectors';
import type {AppAction, AppState} from '../types';

/**
 * One "log message" in the action log
 */
export interface ActionLogItem {
  tstamp: string;
  logId: string;
  message: string;
  isError?: boolean;
}

/*
 * will contain human readable "log messages" of actions (events) that did take place in the current room
 */
export type ActionLogState = ActionLogItem[];

export const actionLogInitialState: ActionLogState = [];

/**
 * Unlike the other reducers, this one works on the WHOLE state: it reads from all portions and modifies only "actionLog"
 *
 * @param state The WHOLE redux state. Already modified by other reducers...
 * @param action
 * @param oldState The whole redux state before the current action modified it in any way
 */
export default function actionLogReducer(
  state: AppState,
  action: AppAction,
  oldState: AppState
): AppState {
  if (!('event' in action)) {
    return state;
  }

  const username = getUsername(state, 'userId' in action.event ? action.event.userId : undefined);

  switch (action.type) {
    // joining / leaving / kicking
    case EVENT_ACTION_TYPES.roomCreated: {
      const {event} = action;
      if (event.correlationId === getPendingJoinCommandId(state)) {
        return {
          ...state,
          actionLog: [toLogItem(`You created room "${event.roomId}"`)]
        };
      } else {
        return state;
      }
    }
    case EVENT_ACTION_TYPES.joinedRoom: {
      const message = action.ourJoin
        ? `You joined room "${getRoomId(state)}"`
        : `${username || 'New user'} joined`;
      return updateLogInState(message);
    }
    case EVENT_ACTION_TYPES.leftRoom: {
      const {event} = action;
      if (event.userId === getOwnUserId(oldState)) {
        return {
          ...state,
          actionLog: [toLogItem('You left the room')] // clear actionLog, just add our new item
        };
      } else {
        return updateLogInState(`${getUsername(oldState, event.userId)} left the room`);
      }
    }
    case EVENT_ACTION_TYPES.kicked: {
      const {event} = action;
      const {payload} = event;
      const kickerName = getUsername(oldState, event.userId);
      const youGotKicked = oldState.users.ownUserId === payload.userId;
      if (youGotKicked) {
        return {
          ...state,
          actionLog: [toLogItem(`You were kicked from the room by ${kickerName}`)] // clear actionLog, just add our new item
        };
      } else {
        return updateLogInState(
          `${getUsername(oldState, payload.userId)} was kicked from the room by ${kickerName}`
        );
      }
    }
    case EVENT_ACTION_TYPES.connectionLost:
      return updateLogInState(`${username} lost the connection`);

    // users properties
    case EVENT_ACTION_TYPES.usernameSet: {
      const oldUsername = getUsersById(oldState)[action.event.userId].username;

      if (oldUsername && oldUsername !== username) {
        return updateLogInState(`"${oldUsername}" is now called "${username}"`);
      }

      if (!oldUsername && username) {
        // user set his username after first join, where user is in room, but username is not yet set (=undefined).
        return updateLogInState(`New user is now called "${username}"`);
      }
      return state;
    }
    case EVENT_ACTION_TYPES.emailSet:
      return updateLogInState(`${username} set his/her email address`);
    case EVENT_ACTION_TYPES.avatarSet:
      return updateLogInState(`${username} set his/her avatar`);
    case EVENT_ACTION_TYPES.excludedFromEstimations: {
      const {payload} = action.event;
      const isOwn = getOwnUserId(state) === payload.userId;
      if (isOwn) {
        return updateLogInState(
          `${username} excluded himself/herself from estimations (Spectator)`
        );
      } else {
        return updateLogInState(
          `${username} excluded ${getUsername(state, payload.userId)} from estimations (Spectator)`
        );
      }
    }
    case EVENT_ACTION_TYPES.includedInEstimations: {
      const {payload} = action.event;
      const isOwn = getOwnUserId(state) === payload.userId;
      if (isOwn) {
        return updateLogInState(
          `${username} included himself/herself in estimations (no longer a Spectator)`
        );
      } else {
        return updateLogInState(
          `${username} included ${getUsername(
            state,
            payload.userId
          )} in estimations (no longer a Spectator)`
        );
      }
    }

    // backlog modifications (stories added, changed, trashed, deleted)
    case EVENT_ACTION_TYPES.storyAdded:
      return updateLogInState(`${username} added new story "${action.event.payload.title}"`);
    case EVENT_ACTION_TYPES.storyChanged:
      return updateLogInState(`${username} changed story "${action.event.payload.title}"`);
    case EVENT_ACTION_TYPES.storyTrashed:
      return updateLogInState(
        `${username} moved story "${getStoryTitle(state, action.event.payload.storyId)}" to trash`
      );
    case EVENT_ACTION_TYPES.storyRestored:
      return updateLogInState(
        `${username} restored story "${getStoryTitle(
          state,
          action.event.payload.storyId
        )}" from trash`
      );
    case EVENT_ACTION_TYPES.storyDeleted:
      return updateLogInState(
        `${username} deleted story "${getStoryTitle(state, action.event.payload.storyId)}"`
      );
    case EVENT_ACTION_TYPES.storySelected: {
      const {payload} = action.event;
      const line = payload.storyId
        ? `${username} selected story "${getStoryTitle(state, payload.storyId)}" for estimation`
        : 'Currently no story is selected';
      return updateLogInState(line);
    }
    case EVENT_ACTION_TYPES.sortOrderSet:
      return updateLogInState(`${username} changed the order of the stories in the backlog`);
    case EVENT_ACTION_TYPES.importFailed:
      return updateLogInState('Story import failed. ' + action.event.payload.message);

    // estimating
    // storyEstimateGiven and storyEstimateCleared are not logged!
    // if user is uncertain and switches between cards -> gives hints to other colleagues
    case EVENT_ACTION_TYPES.consensusAchieved: {
      const {payload} = action.event;
      const matchingCardConfig = getMatchingCardConfig(state, payload.value);
      let message = `Consensus achieved for story "${getStoryTitle(state, payload.storyId)}": ${
        matchingCardConfig.label
      }`;

      if (payload.settled) {
        message = `${message} (${username} manually settled)`;
      }

      return updateLogInState(message);
    }
    case EVENT_ACTION_TYPES.storyValueSet: {
      const {payload} = action.event;
      const matchingCardConfig = getMatchingCardConfig(state, payload.value);
      const message = `${username} manually set value for story "${getStoryTitle(
        state,
        payload.storyId
      )}" to ${matchingCardConfig.label}`;
      return updateLogInState(message);
    }
    case EVENT_ACTION_TYPES.revealed: {
      const {payload} = action.event;
      const storyTitle = getStoryTitle(state, payload.storyId);
      const message = payload.manually
        ? `${username} manually revealed estimates for story "${storyTitle}"`
        : `Estimates were automatically revealed for story "${storyTitle}"`;

      return updateLogInState(message);
    }
    case EVENT_ACTION_TYPES.newEstimationRoundStarted: {
      return updateLogInState(
        `${username} started a new estimation round for story "${getStoryTitle(
          state,
          action.event.payload.storyId
        )}"`
      );
    }

    // ROOM configuration
    case EVENT_ACTION_TYPES.cardConfigSet:
      return updateLogInState(`${username} set new custom card configuration for this room`);
    case EVENT_ACTION_TYPES.roomConfigSet: {
      const autoRevealOnOff = state.room.autoReveal ? 'on' : 'off';
      const confidenceOnOff = state.room.withConfidence ? 'on' : 'off';
      const url = state.room.issueTrackingUrl ? state.room.issueTrackingUrl : '-';

      return updateLogInState(
        `${username} set the room configuration: Auto Reveal is ${autoRevealOnOff}, Confidence is ${confidenceOnOff}, Issue Tracking URL is ${url}`
      );
    }
    case EVENT_ACTION_TYPES.passwordSet:
      return updateLogInState(`${username} set a password for this room`);
    case EVENT_ACTION_TYPES.passwordCleared:
      return updateLogInState(`${username} removed password protection for this room`);

    // command rejected
    case EVENT_ACTION_TYPES.commandRejected: {
      const {payload} = action.event;
      return updateLogInState({
        message: `Command "${payload.command.name}" was not successful. \n ${payload.reason}`,
        isError: true
      });
    }

    default:
      return state;
  }

  function toLogItem(logObject: string | {message: string; isError?: boolean}): ActionLogItem {
    const tstamp = formatTime(Date.now());
    const logId = uuid();
    if (typeof logObject === 'string') {
      return {tstamp, logId, message: logObject};
    } else {
      return {tstamp, logId, message: logObject.message, isError: logObject.isError};
    }
  }

  function updateLogInState(logObject: string | {message: string; isError?: boolean}): AppState {
    return {
      ...state,
      actionLog: [toLogItem(logObject), ...state.actionLog]
    };
  }
}

function getUsername(state: AppState, userId: string | undefined): string {
  if (userId === undefined) {
    return 'New user';
  }
  return state.users?.usersById?.[userId]?.username || 'New user';
}

function getStoryTitle(state: AppState, storyId: string): string {
  const matchingStory = getStoryById(state, storyId);
  if (matchingStory) {
    return matchingStory.title;
  } else {
    return 'Unknown Story';
  }
}
