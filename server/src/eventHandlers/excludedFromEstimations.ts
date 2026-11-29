import type {EventHandler} from '../types.js';
import {modifyUser} from './roomModifiers.js';

/**
 * Sets "excluded" flag on user to true.
 * (user is now a "spectator")
 */
const excludedFromEstimationsEventHandler: EventHandler<'excludedFromEstimations'> = (
  room,
  eventPayload
) => {
  return modifyUser(room, eventPayload.userId, (user) => ({
    ...user,
    excluded: true
  }));
};

export default excludedFromEstimationsEventHandler;
