import type {JoinedRoomUser} from '@poinz/shared';

import {EVENT_ACTION_TYPES, ROOM_STATE_FETCHED} from '../actions/eventActions';
import type {AppAction} from '../types';

/**
 * A user in our state. All users in a room have a username, except the joining user of a freshly created room (until "usernameSet" is received).
 */
export type ClientUser = JoinedRoomUser;

export interface UsersState {
  ownUserId: string | undefined;
  ownUserToken: string | undefined;
  usersById: Record<string, ClientUser>;
}

/*
 * in our frontend, we store users as object (key is the user's id).
 * this differs from the Poinz Backend, where users is a array...
 */
export const usersInitialState: UsersState = {
  ownUserId: undefined,
  ownUserToken: undefined,
  usersById: {}
};

/**
 * @param state The "users" portion of the redux state
 * @param action
 * @param ownUserId
 */
export default function usersReducer(
  state: UsersState = usersInitialState,
  action: AppAction,
  ownUserId?: string
): UsersState {
  switch (action.type) {
    case ROOM_STATE_FETCHED:
      return {
        ...state,
        usersById: indexUsers(action.room.users)
      };

    // joining, leaving room
    case EVENT_ACTION_TYPES.joinedRoom: {
      if (action.ourJoin) {
        return {
          ...state,
          ownUserId: action.event.userId,
          usersById: indexUsers(action.event.payload.users)
        };
      } else {
        return {
          ...state,
          usersById: indexUsers(action.event.payload.users)
        };
      }
    }
    case EVENT_ACTION_TYPES.tokenIssued: {
      // just to make sure.. backend will only send tokenIssued to one client anyways..
      if (action.event.userId === ownUserId) {
        return {
          ...state,
          ownUserToken: action.event.payload.token
        };
      } else {
        return state;
      }
    }
    case EVENT_ACTION_TYPES.kicked: {
      const kickedUserId = action.event.payload.userId;
      if (kickedUserId === ownUserId) {
        // you got kicked ;)
        return {...usersInitialState};
      } else {
        return deleteUser(state, kickedUserId);
      }
    }
    case EVENT_ACTION_TYPES.leftRoom: {
      if (action.event.userId === ownUserId) {
        return {...usersInitialState};
      } else {
        return deleteUser(state, action.event.userId);
      }
    }
    case EVENT_ACTION_TYPES.connectionLost: {
      return modifyUser(state, action.event.userId, (user) => ({
        ...user,
        disconnected: true
      }));
    }

    // user properties modifications
    case EVENT_ACTION_TYPES.avatarSet: {
      return modifyUser(state, action.event.userId, (user) => ({
        ...user,
        avatar: action.event.payload.avatar
      }));
    }

    case EVENT_ACTION_TYPES.emailSet: {
      return modifyUser(state, action.event.userId, (user) => ({
        ...user,
        email: action.event.payload.email,
        emailHash: action.event.payload.emailHash
      }));
    }

    case EVENT_ACTION_TYPES.usernameSet: {
      return modifyUser(state, action.event.userId, (user) => ({
        ...user,
        username: action.event.payload.username
      }));
    }

    // including / excluding user from estimation
    case EVENT_ACTION_TYPES.excludedFromEstimations: {
      return modifyUser(state, action.event.payload.userId, (user) => ({
        ...user,
        excluded: true
      }));
    }
    case EVENT_ACTION_TYPES.includedInEstimations: {
      return modifyUser(state, action.event.payload.userId, (user) => ({
        ...user,
        excluded: false
      }));
    }
  }

  return state;
}

/**
 * index given users array by userId into a map
 *
 * @param usersArray Array of users objects as in payload of backend events
 */
function indexUsers(usersArray: JoinedRoomUser[] | undefined): Record<string, ClientUser> {
  return (usersArray || []).reduce<Record<string, ClientUser>>((total, currentUser) => {
    total[currentUser.id] = currentUser;
    return total;
  }, {});
}

/**
 * Modify one user in the given state
 *
 * @param state
 * @param userId
 * @param modifier Will be invoked with the matching user from the user map (only if such a user is in the map)
 */
function modifyUser(
  state: UsersState,
  userId: string | undefined,
  modifier: (user: ClientUser) => ClientUser
): UsersState {
  if (!userId) {
    return state;
  }
  if (!state.usersById[userId]) {
    return state;
  }
  const modifiedUser = modifier(state.usersById[userId]);

  return {
    ...state,
    usersById: {
      ...state.usersById,
      [userId]: modifiedUser
    }
  };
}

/**
 * delete the matching user in the state
 *
 * @param state
 * @param userId
 */
function deleteUser(state: UsersState, userId: string): UsersState {
  const modifiedUsers = {...state.usersById};
  delete modifiedUsers[userId];

  return {
    ...state,
    usersById: modifiedUsers
  };
}
