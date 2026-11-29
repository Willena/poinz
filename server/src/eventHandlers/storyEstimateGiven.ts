import type {EventHandler} from '../types.js';
/**
 * Stores the given estimation value on the story for the given user
 */
import {modifyStory} from './roomModifiers.js';

const storyEstimateGivenEventHandler: EventHandler<'storyEstimateGiven'> = (
  room,
  eventPayload,
  userId
) => {
  let modifiedRoom = modifyStory(room, eventPayload.storyId, (story) => ({
    ...story,
    estimations: {
      ...story.estimations,
      [userId]: eventPayload.value
    }
  }));

  const confidence = eventPayload.confidence;
  if (confidence) {
    modifiedRoom = modifyStory(modifiedRoom, eventPayload.storyId, (story) => ({
      ...story,
      estimationsConfidence: {
        ...story.estimationsConfidence,
        [userId]: confidence
      }
    }));
  }
  return modifiedRoom;
};

export default storyEstimateGivenEventHandler;
