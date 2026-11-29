import type {User} from '@poinz/shared';

import {trackEvent} from '../analytics.js';
import type {EventHandler} from '../types.js';

/**
 * A user joined a room: update "users" array in room object.
 * "users" array is already correctly built in handler of joinRoom command (../commandHandlers/joinRoom.js)
 */
const joinedRoomEventHandler: EventHandler<'joinedRoom'> = (room, eventPayload, userId) => {
  // Track room join event
  trackEvent(
    'room_joined',
    {
      roomId: room.id,
      timestamp: Date.now(),
      totalUsers: room.users.length + 1,
      isNewRoom: room.users.length === 0
    },
    userId
  );

  return {
    ...room,
    // the joining user of a new room has no username yet. It is set by the subsequent "usernameSet" event
    users: eventPayload.users as User[]
  };
};

export default joinedRoomEventHandler;
