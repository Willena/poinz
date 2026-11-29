import type {JsonSchema} from 'tv4';
import type {CommandHandler} from '../types.js';
/**
 * A user removes a disconnected user from the room.
 *
 */
import {throwIfUserIdNotFoundInRoom} from './commonPreconditions.js';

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
            userId: {
              type: 'string',
              format: 'uuid'
            }
          },
          required: ['userId'],
          additionalProperties: false
        }
      }
    }
  ]
};

const kickCommandHandler: CommandHandler<'kick'> = {
  schema,
  preCondition: (room, command, userId) => {
    if (userId === command.payload.userId) {
      throw new Error('User cannot kick himself!');
    }

    throwIfUserIdNotFoundInRoom(room, command.payload.userId);
  },
  fn: (pushEvent, _room, command) => {
    pushEvent('kicked', {userId: command.payload.userId});
  }
};

export default kickCommandHandler;
