import type {EventHandler} from '../types.js';
/**
 * user set his name
 */
import {modifyUser} from './roomModifiers.js';

const usernameSetEventHandler: EventHandler<'usernameSet'> = (room, eventPayload, userId) => {
  return modifyUser(room, userId, (user) => ({
    ...user,
    username: eventPayload.username
  }));
};

export default usernameSetEventHandler;
