import type {JsonSchema} from 'tv4';
import type {CommandHandler} from '../types.js';
/**
 * A user sets his username.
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
            username: {
              type: 'string',
              format: 'username'
            }
          },
          required: ['username'],
          additionalProperties: false
        }
      }
    }
  ]
};

const setUsernameCommandHandler: CommandHandler<'setUsername'> = {
  schema,
  fn: (pushEvent, _room, command, _userId, authenticatedUser) => {
    if (authenticatedUser && authenticatedUser !== command.payload.username) {
      return;
      //throw new Error('Cannot change username when authenticated via proxy');
    }
    pushEvent('usernameSet', command.payload);
  }
};

export default setUsernameCommandHandler;
