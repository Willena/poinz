import log from 'loglevel';
import type {
  AnyPoinzEvent,
  CommandRejectedEvent,
  EventName,
  PoinzEvent,
  RoomStateDto
} from '@poinz/shared';

import history from '../getBrowserHistory';
import {getRoom} from '../../services/restApi/roomService';
import {getRoomId} from '../room/roomSelectors';
import {getOwnUserToken} from '../users/usersSelectors';
import {getPendingJoinCommandId} from '../joining/joiningSelectors';
import type {AppDispatch, AppState, AppThunk} from '../types';

/* TYPES */
export const ROOM_STATE_FETCHED = 'ROOM_STATE_FETCHED';
export const EVENT_RECEIVED = 'EVENT_RECEIVED';

/* all action types for backend events  in one object for convenience */
export const EVENT_ACTION_TYPES = {
  roomCreated: 'ROOM_CREATED',
  joinedRoom: 'JOINED_ROOM',
  leftRoom: 'LEFT_ROOM',
  kicked: 'KICKED',
  connectionLost: 'CONNECTION_LOST',
  commandRejected: 'COMMAND_REJECTED',
  storyAdded: 'STORY_ADDED',
  storySelected: 'STORY_SELECTED',
  importFailed: 'IMPORT_FAILED',
  usernameSet: 'USERNAME_SET',
  emailSet: 'EMAIL_SET',
  avatarSet: 'AVATAR_SET',
  storyEstimateGiven: 'STORY_ESTIMATE_GIVEN',
  consensusAchieved: 'CONSENSUS_ACHIEVED',
  storyEstimateCleared: 'STORY_ESTIMATE_CLEARED',
  revealed: 'REVEALED',
  newEstimationRoundStarted: 'NEW_ESTIMATION_ROUND_STARTED',
  excludedFromEstimations: 'EXCLUDED_FROM_ESTM',
  includedInEstimations: 'INCLUDED_IN_ESTM',
  storyChanged: 'STORY_CHANGED',
  storyDeleted: 'STORY_DELETED',
  storyTrashed: 'STORY_TRASHED',
  storyRestored: 'STORY_RESTORED',
  cardConfigSet: 'CARD_CONFIG_SET',
  passwordSet: 'PASSWORD_SET',
  passwordCleared: 'PASSWORD_CLEARED',
  roomConfigSet: 'ROOM_CONFIG_SET',
  tokenIssued: 'TOKEN_ISSUED',
  sortOrderSet: 'SORT_ORDER_SET',
  storyValueSet: 'STORY_VALUE_SET'
} as const satisfies Record<EventName, string>;

type EventActionTypes = typeof EVENT_ACTION_TYPES;

/**
 * Generic action, dispatched for every event that is received.
 */
export interface EventReceivedAction {
  type: typeof EVENT_RECEIVED;
  eventName: EventName;
  correlationId: string | undefined;
}

export interface RoomStateFetchedAction {
  type: typeof ROOM_STATE_FETCHED;
  room: RoomStateDto;
}

/**
 * The specific action for the backend event with the given name.
 * If the "joinedRoom" event is the result of our own "joinRoom" command, the action has the flag "ourJoin".
 */
export type EventAction<N extends EventName> = {
  type: EventActionTypes[N];
  event: PoinzEvent<N>;
} & (N extends 'joinedRoom' ? {ourJoin?: true} : unknown);

/**
 * All specific event actions. Discriminated union on the `type` property.
 */
export type SpecificEventAction = {[N in EventName]: EventAction<N>}[EventName];

/* ACTION CREATORS */

/**
 * Our client received an event over the websocket, which is now transformed into two redux actions.
 * One generic "EVENT_RECEIVED" action and one specific action. The type of the specific redux action will match the name of the event.
 */
export const eventReceived =
  (event: AnyPoinzEvent): AppThunk =>
  (dispatch, getState) => {
    const state = getState();
    if (!EVENT_ACTION_TYPES[event.name]) {
      log.error(`Unknown incoming event type ${event.name}. Will ignore!`);
      return;
    }

    if (log.getLevel() <= log.levels.DEBUG && event.roomId !== getRoomId(state)) {
      log.debug(
        `Received event "${event.name}" has roomId=${
          event.roomId
        }. Our state has roomId=${getRoomId(state)}`
      );
    }

    dispatchGenericEvent(dispatch, event);

    dispatchSpecificEvent(dispatch, event, state);

    if (event.name === 'joinedRoom') {
      history.push('/' + event.roomId);
    }

    if (event.name === 'commandRejected') {
      tryToRecoverOnRejection(event, dispatch, getState);
    }
  };

/**
 * Dispatches a generic "EVENT_RECEIVED"  redux action
 */
const dispatchGenericEvent = (dispatch: AppDispatch, event: AnyPoinzEvent) => {
  dispatch({
    type: EVENT_RECEIVED,
    eventName: event.name,
    correlationId: event.correlationId
  });
};

/**
 * Dispatches a specific redux action (see EVENT_ACTION_TYPES)
 */
const dispatchSpecificEvent = (dispatch: AppDispatch, event: AnyPoinzEvent, state: AppState) => {
  const type = EVENT_ACTION_TYPES[event.name];
  const isJoinedRoomEvent = type === EVENT_ACTION_TYPES.joinedRoom;
  const isOurJoin = isJoinedRoomEvent && getPendingJoinCommandId(state) === event.correlationId;

  // the "type" is always the one that matches the name of the event. TS cannot correlate the two union types.
  const specificEventAction = {
    event,
    type,
    ...(isOurJoin ? {ourJoin: true} : {})
  } as SpecificEventAction;
  dispatch(specificEventAction);
};

/**
 * If a command failed, the server sends a "commandRejected" event.
 * From some rejections, we might be able to recover by reloading the room state from the backend.
 * Obviously there are situations where there is a mismatch between server and client state.
 * (e.g. race condition when two users act "nearly simultaneously": first user reveals story, second user changes his estimation, before "storyRevealed" reached his browser -> giveStoryEstimate will be rejected)
 */
const RECOVERABLE_COMMANDS: string[] = [
  'giveStoryEstimate',
  'clearStoryEstimate',
  'newEstimationRound',
  'reveal',
  'deleteStory',
  'trashStory',
  'kick'
];
const tryToRecoverOnRejection = (
  event: CommandRejectedEvent,
  dispatch: AppDispatch,
  getState: () => AppState
) => {
  const state = getState();
  const roomId = getRoomId(state);
  if (!event.payload || !event.payload.command || !roomId) {
    return;
  }

  const failedCommandName = event.payload.command.name;
  if (failedCommandName !== undefined && RECOVERABLE_COMMANDS.includes(failedCommandName)) {
    getRoom(roomId, getOwnUserToken(state)).then((data) =>
      dispatch({
        type: ROOM_STATE_FETCHED,
        room: data
      })
    );
  }
};
