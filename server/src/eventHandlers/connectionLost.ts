import type {EventHandler} from '../types.js';
import {modifyUser} from './roomModifiers.js';

/**
 * Marks user as "disconnected".
 */
const connectionLostEventHandler: EventHandler<'connectionLost'> = (
  room,
  _eventPayload,
  userId
) => {
  return modifyUser(room, userId, (user) => ({
    ...user,
    disconnected: true
  }));
};

export default connectionLostEventHandler;
