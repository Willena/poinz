import type {JsonSchema} from 'tv4';
import type {CommandHandler} from '../types.js';
/**
 * A user wants to leave the room.
 * Is also produced by the socketServer itself on connection lost!
 *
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
            connectionLost: {
              type: 'boolean'
            }
          },
          required: [],
          additionalProperties: false
        }
      }
    }
  ]
};

const leaveRoomCommandHandler: CommandHandler<'leaveRoom'> = {
  schema,
  fn: (pushEvent, _room, command) => {
    if (command.payload.connectionLost) {
      pushEvent('connectionLost', {});
    } else {
      pushEvent('leftRoom', {});
    }
  }
};

export default leaveRoomCommandHandler;
