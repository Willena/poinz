import type {JsonSchema} from 'tv4';
import type {CommandHandler} from '../types.js';
import {createHash} from 'crypto';

/**
 * A user sets his email address (used for Gravatar image fetching. See https://en.gravatar.com/ ).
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
            email: {
              type: 'string',
              format: 'email'
            }
          },
          comment:
            'do not set email as required. if not set or empty string (or falsy value) will reset email',
          required: [],
          additionalProperties: false
        }
      }
    }
  ]
};

const setEmailCommandHandler: CommandHandler<'setEmail'> = {
  schema,
  fn: (pushEvent, _room, command) => {
    // the schema does not require "email". If it is omitted, hashing throws and the command is rejected.
    const email = command.payload.email as string;
    pushEvent('emailSet', {email, emailHash: calcEmailHash(email)});
  }
};

export default setEmailCommandHandler;

export function calcEmailHash(email: string): string {
  return createHash('md5').update(email).digest('hex');
}
