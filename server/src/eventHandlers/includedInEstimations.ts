import type {EventHandler} from '../types.js';
import {modifyUser} from './roomModifiers.js';

/**
 * Sets "excluded" flag on user to false.
 * (user is no longer "spectator")
 */
const includedInEstimationsEventHandler: EventHandler<'includedInEstimations'> = (
  room,
  eventPayload
) => {
  return modifyUser(room, eventPayload.userId, (user) => ({
    ...user,
    excluded: false
  }));
};

export default includedInEstimationsEventHandler;
