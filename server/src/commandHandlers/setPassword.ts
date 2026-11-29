import type {JsonSchema} from 'tv4';
import type {CommandHandler, PasswordSetInternalPayload} from '../types.js';
import {hashRoomPassword} from '../auth/roomPasswordService.js';

/**
 * A user sets (or re-sets) a password for this room. If the password is undefined or empty, the password protection is removed (passwordCleared event).
 * Currently this can be done without specifying the old password.
 *
 * Note: All currently valid JWT will still be valid even after password is edited. currently expiration time for our tokens is 60 minutes.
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
            password: {
              type: 'string',
              minLength: 0 // allow zero length in order to "clear" room password
            }
          },
          comment:
            'do not set password as required. if not set or empty string (or falsy value) will reset pw -> remove pw protection from room',
          required: [],
          additionalProperties: false
        }
      }
    }
  ]
};

const setPasswordCommandHandler: CommandHandler<'setPassword'> = {
  schema,
  fn: (pushEvent, _room, command) => {
    if (command.payload.password) {
      const eventPayload: PasswordSetInternalPayload = {
        password: hashRoomPassword(command.payload.password)
      };
      pushEvent('passwordSet', eventPayload);
    } else {
      pushEvent('passwordCleared', {});
    }
  }
};

export default setPasswordCommandHandler;
