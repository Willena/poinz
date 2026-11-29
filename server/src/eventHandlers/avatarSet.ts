import type {EventHandler} from '../types.js';
import {modifyUser} from './roomModifiers.js';

/**
 * user sets his avatar (number)
 */
const avatarSetEventHandler: EventHandler<'avatarSet'> = (room, eventPayload, userId) => {
  return modifyUser(room, userId, (user) => ({
    ...user,
    avatar: eventPayload.avatar
  }));
};

export default avatarSetEventHandler;
