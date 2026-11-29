import type {JsonSchema} from 'tv4';
import type {Room, StoryAddedEventPayload} from '@poinz/shared';
import type {CommandHandler} from '../types.js';
import uuid from '../uuid.js';
import hasActiveStories from './hasActiveStories.js';

/**
 * A user adds a story to the estimation backlog of the room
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
          required: ['title'],
          additionalProperties: false
        }
      }
    }
  ]
};

const addStoryCommandHandler: CommandHandler<'addStory'> = {
  schema,
  fn: (pushEvent, room: Room, command) => {
    const newStoryId = uuid();
    const eventPayload: StoryAddedEventPayload = {
      storyId: newStoryId,
      title: command.payload.title,
      estimations: {},
      createdAt: Date.now()
    };

    if (command.payload.description) {
      eventPayload.description = command.payload.description;
    }

    pushEvent('storyAdded', eventPayload);

    if (!hasActiveStories(room)) {
      // this is the first story that gets added (or all other stories are "trashed")
      pushEvent('storySelected', {storyId: newStoryId});
    }
  }
};

export default addStoryCommandHandler;
