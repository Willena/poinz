import type {JsonSchema} from 'tv4';
import type {CommandHandler} from '../types.js';
import {throwIfStoryTrashed} from './commonPreconditions.js';

/**
 * A user changes the title and/or description of a story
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
            },
            title: {
              type: 'string',
              minLength: 1,
              maxLength: 1000
            },
            description: {
              type: 'string',
              minLength: 0,
              maxLength: 20000
            }
          },
          required: ['title', 'description', 'storyId'],
          additionalProperties: false
        }
      }
    }
  ]
};

const changeStoryCommandHandler: CommandHandler<'changeStory'> = {
  schema,
  preCondition: (room, command) => {
    throwIfStoryTrashed(room, command.payload.storyId);
  },
  fn: (pushEvent, _room, command) => {
    pushEvent('storyChanged', command.payload);
  }
};

export default changeStoryCommandHandler;
