import type {JsonSchema} from 'tv4';
import type {CommandHandler} from '../types.js';
import {throwIfStoryTrashed} from './commonPreconditions.js';

/**
 * A user selected a story (marked it as the "current" story to estimate)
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

const selectStoryCommandHandler: CommandHandler<'selectStory'> = {
  schema,
  preCondition: (room, command) => {
    throwIfStoryTrashed(room, command.payload.storyId);
  },
  fn: (pushEvent, _room, command) => {
    pushEvent('storySelected', {storyId: command.payload.storyId});
  }
};

export default selectStoryCommandHandler;
