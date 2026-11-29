import {trackEvent} from '../analytics.js';
import type {EventHandler} from '../types.js';

/**
 * A room was created. Creates a new default room object
 */
const roomCreatedEventHandler: EventHandler<'roomCreated'> = (room, _, userId) => {
  // Track room creation event
  trackEvent(
    'room_created',
    {
      roomId: room.id,
      timestamp: Date.now()
    },
    userId
  );

  return {
    id: room.id,
    users: [],
    stories: [],
    created: Date.now(),
    autoReveal: true,
    withConfidence: false,
    issueTrackingUrl: undefined,
    // set (again) by the commandProcessor, right before the room is stored. Required by our Room type.
    lastActivity: Date.now(),
    markedForDeletion: false
  };
};

export default roomCreatedEventHandler;
