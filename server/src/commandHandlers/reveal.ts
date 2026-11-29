import type {JsonSchema} from 'tv4';
import type {Room} from '@poinz/shared';
import type {CommandHandler} from '../types.js';
/**
 * A user manually reveals estimates for a certain story
 * Users may only reveal the currently selected story
 * If story is already revealed, reject command.
 *
 */
import {getMatchingStoryOrThrow} from './commonPreconditions.js';
import {trackEvent} from '../analytics.js';

const schema: JsonSchema = {
  allOf: [
    {
      $ref: 'command'
    },
    {
      properties: {
        payload: {
          type: 'object',
          properties: {
            storyId: {
              type: 'string',
              format: 'uuid'
            }
          },
          required: ['storyId'],
          additionalProperties: false
        }
      }
    }
  ]
};

const revealCommandHandler: CommandHandler<'reveal'> = {
  schema,
  preCondition: (room, command) => {
    if (room.selectedStory !== command.payload.storyId) {
      throw new Error('Can only reveal currently selected story!');
    }

    const matchingStory = getMatchingStoryOrThrow(room, command.payload.storyId);

    if (matchingStory.revealed) {
      throw new Error('Story is already revealed');
    }
  },
  fn: (pushEvent, room: Room, command) => {
    pushEvent('revealed', {
      storyId: command.payload.storyId,
      manually: true
    });

    const matchingStory = getMatchingStoryOrThrow(room, command.payload.storyId);
    const estimValues = Object.values(matchingStory.estimations);

    // Track the reveal event
    trackEvent('estimation_reveal', {
      manually: true
    });

    if (allEstimationsSame(estimValues)) {
      pushEvent('consensusAchieved', {
        storyId: command.payload.storyId,
        value: estimValues[0]
      });
    }
  }
};

function allEstimationsSame(estimationValues: number[]): boolean {
  if (estimationValues.length < 1) {
    return false;
  }
  const firstValue = estimationValues[0];
  return estimationValues.every((est) => est === firstValue);
}

export default revealCommandHandler;
