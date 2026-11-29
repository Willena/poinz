import tv4 from 'tv4';
import type {JsonSchema, ValidationError} from 'tv4';
import type {AnyCommand} from '@poinz/shared';

import getLogger from '../getLogger.js';
import {registerCustomFormats} from './customFormats.js';
import roomSchema from '../roomSchema.js';
import type {RawCommand} from '../types.js';

const LOGGER = getLogger('commandSchemaValidator');

/**
 * Validates the given (raw, untrusted) command. Throws if the command is invalid.
 * If it returns normally, the command adheres to its schema and is thus a valid {@link AnyCommand}.
 */
export type CommandValidator = (cmd: RawCommand) => asserts cmd is AnyCommand;

/**
 * Creates a new instance of the validator-function
 *
 * Every command that is received by the server is checked for structural integrity (i.e. adheres to its defined schema).
 * The schema is defined as v4 json schema on the respective commandHandler.
 * Every command is checked against its schema via "tv4" (See https://github.com/geraintluff/tv4)
 *
 * (see also http://json-schema.org/, https://www.npmjs.com/package/tv4)
 *
 * @param commandSchemas An object containing all schemas for all commands
 * @return A new validate function
 */
export function commandSchemaValidatorFactory(
  commandSchemas: Record<string, JsonSchema>
): CommandValidator {
  const tvInstance = tv4.freshApi();

  // add the base command schema, which is referenced from all others (    $ref: 'command'    )
  if (!commandSchemas.command) {
    throw new Error('Fatal Error: given commandSchemas object must contain a schema "command"');
  }
  tvInstance.addSchema(commandSchemas.command);

  registerCustomFormats(tvInstance);

  return validate;

  /**
   * Validates the given command against its schema.
   * for every command (command.name) there must be a json schema with a matching file name.
   *
   * (see http://json-schema.org/, https://www.npmjs.com/package/tv4)
   **/
  function validate(cmd: RawCommand): asserts cmd is AnyCommand {
    if (!cmd.name) {
      // without a name we can't even load the right schema
      throw new CommandValidationError(new Error('Command must contain a name!'), cmd);
    }

    const schema = typeof cmd.name === 'string' ? commandSchemas[cmd.name] : undefined;

    if (!schema) {
      throw new CommandValidationError(
        new Error(`Cannot validate command, no matching schema found for "${cmd.name}"!`),
        cmd
      );
    }

    const valid = tvInstance.validate(cmd, schema); // we no longer use validateMultiple. quite a big impact on performance
    if (!valid) {
      throw new CommandValidationError(
        new Error(formatValidationErrorMessage(tvInstance.error)),
        cmd
      );
    }
  }
}

/**
 *
 */
export function roomSchemaValidatorFactory(): (room: unknown) => void {
  const tvInstance = tv4.freshApi();

  registerCustomFormats(tvInstance);

  return validate;

  /**
   * Validates the given room against its schema.
   **/
  function validate(room: unknown): void {
    const valid = tvInstance.validate(room, roomSchema); // we no longer use validateMultiple. quite a big impact on performance
    if (!valid) {
      throw new Error(
        `Invalid room object: ${formatValidationErrorMessage(
          tvInstance.error
        )}    See /server/src/roomSchema.ts if you want to modify the room schema...`
      );
    }
  }
}

/**
 * loads all command validation schemas
 */
export function getSchemasFromRealCommandHandlers(
  commandHandlers: Record<string, {schema: JsonSchema}>
): Record<string, JsonSchema> {
  LOGGER.info('gathering command schemas defined in given command handlers...');

  return Object.entries(commandHandlers).reduce<Record<string, JsonSchema>>(
    (total, currentEntry) => {
      total[currentEntry[0]] = currentEntry[1].schema;
      return total;
    },
    {}
  );
}

function formatValidationErrorMessage(tv4Err: ValidationError): string {
  return `${tv4Err.message} in ${tv4Err.dataPath || '-'}`;
}

class CommandValidationError extends Error {
  constructor(err: Error, cmd: RawCommand) {
    super(`Command validation Error during "${cmd.name}": ${err.message}`);
    this.stack = err.stack;
    this.name = this.constructor.name;
  }
}
