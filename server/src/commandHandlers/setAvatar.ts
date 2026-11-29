import type {JsonSchema} from 'tv4';
import type {CommandHandler} from '../types.js';
/**
 * A user sets his avatar. Identified with a number, starting with 0.
 * Only the client (App) knows which and how many avatars exist and also which number maps to which avatar.
 * Currently, 0 is the "anonymous" avatar and used by default.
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
            avatar: {
              type: 'number'
            }
          },
          required: ['avatar'],
          additionalProperties: false
        }
      }
    }
  ]
};

const setAvatarCommandHandler: CommandHandler<'setAvatar'> = {
  schema,
  fn: (pushEvent, _room, command) => {
    pushEvent('avatarSet', command.payload);
  }
};

export default setAvatarCommandHandler;
