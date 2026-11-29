import type {JsonSchema} from 'tv4';
import type {Room} from '@poinz/shared';
import type {CommandHandler} from '../types.js';
import {getMatchingStoryOrThrow} from './commonPreconditions.js';

/**
 * A user restores a story.
 * A story must be first marked as "trashed", before it can be restored.
 * Story will no longer be marked as "trashed".
 */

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

const restoreStoryCommandHandler: CommandHandler<'restoreStory'> = {
  schema,
  preCondition: (room, command) => {
    const matchingStory = getMatchingStoryOrThrow(room, command.payload.storyId);

    if (!matchingStory.trashed) {
      throw new Error(
        `Given story ${command.payload.storyId} in room ${room.id} is not marked as "trashed". Nothing to restore...`
      );
    }
  },
  fn: (pushEvent, room: Room, command) => {
    pushEvent('storyRestored', command.payload);

    if (!room.selectedStory) {
      pushEvent('storySelected', {storyId: command.payload.storyId});
    }
  }
};

export default restoreStoryCommandHandler;
