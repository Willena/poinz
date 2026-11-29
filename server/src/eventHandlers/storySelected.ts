import type {EventHandler} from '../types.js';
/**
 * Store id of given story as "selectedStory"
 */
const storySelectedEventHandler: EventHandler<'storySelected'> = (room, eventPayload) => ({
  ...room,
  selectedStory: eventPayload.storyId
});

export default storySelectedEventHandler;
