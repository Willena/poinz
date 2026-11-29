import {createSelector} from 'reselect';

import type {AppState} from '../types';
import type {ClientUser} from './usersReducer';

export const getOwnUserId = (state: AppState): string | undefined => state.users.ownUserId;
export const getOwnUserToken = (state: AppState): string | undefined => state.users.ownUserToken;
export const getUsersById = (state: AppState): Record<string, ClientUser> => state.users.usersById;

/**
 * Returns the number of users in our room.
 */
export const getUserCount = createSelector([getUsersById], (users): number => {
  if (users) {
    return Object.keys(users).length;
  }
  return 0;
});

/**
 * Returns our own user. Is undefined, if we did not join a room.
 */
export const getOwnUser = createSelector(
  [getUsersById, getOwnUserId],
  (users, ownUserId): ClientUser | undefined => (ownUserId ? users[ownUserId] : undefined)
);

/**
 * Returns an array of all users in our room, specially sorted: my own user always first.
 * All normal users sorted alphabetically (username)
 * All excluded users last
 */
export const getSortedUserArray = createSelector(
  [getUsersById, getOwnUserId],
  (users, ownUserId): ClientUser[] => {
    const userArray = Object.values(users || {});
    userArray.sort(myUserFirstExcludedLast.bind(undefined, ownUserId));
    return userArray;
  }
);

const myUserFirstExcludedLast = (
  ownUserId: string | undefined,
  userA: ClientUser,
  userB: ClientUser
): number => {
  if (userA.id === ownUserId) {
    return -1;
  }
  if (userB.id === ownUserId) {
    return 1;
  }

  if (userA.excluded && !userB.excluded) {
    return 1;
  }

  if (userB.excluded && !userA.excluded) {
    return -1;
  }

  if (userA.username && userB.username) {
    return userA.username.localeCompare(userB.username);
  }

  if (userA.username) {
    return -1;
  }
  if (userB.username) {
    return 1;
  }
  return 0;
};
