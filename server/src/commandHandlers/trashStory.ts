import type {JsonSchema} from 'tv4';
import type {Command, Room} from '@poinz/shared';
import type {CommandHandler} from '../types.js';
import {getMatchingStoryOrThrow} from './commonPreconditions.js';

/**
 * A user "trashes" a story  (marked as trashed, still in room).
 *
 * If the story that is "trashed" is the selectedStory in the room, an additional "storySelected" event is produced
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

const trashStoryCommandHandler: CommandHandler<'trashStory'> = {
  schema,
  preCondition: (room, command) => {
    getMatchingStoryOrThrow(room, command.payload.storyId);
  },
  fn: (pushEvent, room: Room, command) => {
    pushEvent('storyTrashed', command.payload);

    if (room.selectedStory === command.payload.storyId) {
      pushEvent('storySelected', {storyId: findNextStoryToSelect(room, command)});
    }
  }
};

export default trashStoryCommandHandler;

function findNextStoryToSelect(
  room: Room,
  trashCommand: Command<'trashStory'>
): string | undefined {
  const remainingStories = (room.stories || []).filter(
    (story) => !story.trashed && story.id !== trashCommand.payload.storyId
  );

  if (remainingStories.length > 0) {
    return remainingStories[0].id;
  }
  return undefined;
}
