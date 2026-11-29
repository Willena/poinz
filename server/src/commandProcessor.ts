import fastq from 'fastq';
import type {JsonSchema} from 'tv4';
import type {AnyCommand, CommandName, PristineRoom, Room} from '@poinz/shared';

import uuid from './uuid.js';
import getLogger from './getLogger.js';
import {throwIfUserIdNotFoundInRoom} from './commandHandlers/commonPreconditions.js';
import {
  commandSchemaValidatorFactory,
  roomSchemaValidatorFactory,
  getSchemasFromRealCommandHandlers
} from './validation/schemaValidators.js';
import type {CommandValidator} from './validation/schemaValidators.js';
import type {
  CommandHandler,
  CommandHandlers,
  EventHandlers,
  ProcessCommand,
  ProcessCommandResult,
  ProducedEvent,
  PushEvent,
  RawCommand,
  RoomsStore
} from './types.js';

const LOGGER = getLogger('commandProcessor');

/**
 * One job in the command queue
 */
interface CommandJob {
  command: RawCommand;
  userId: string;
  authenticatedUser?: string;
}

/**
 * Applies one produced event to the room. Receives the current room and returns the new room.
 */
type RoomUpdate = (currentRoom: Room | PristineRoom) => Room;

/**
 * -- "The Core component" of the poinz backend --
 *
 * The command processor handles all incoming commands. And performs the same 7 steps for each command (details see below).
 *
 * If a command is processed successfully, a list of produced events is returned (wrapped in a promise)
 *
 * Command processing can fail due to a number of reasons: unknown command, invalid structure, preconditions that fail, etc. In this case, the returned promise will reject with an Error
 *
 * @param commandHandlers A collection of command handlers indexed by command name
 * @param baseCommandSchema The base command schema that every command must fulfil. (can be referenced by all commands).
 * @param eventHandlers
 * @param store The Rooms Store
 * @returns the processCommand function
 */
export default function commandProcessorFactory(
  commandHandlers: CommandHandlers,
  baseCommandSchema: JsonSchema,
  eventHandlers: EventHandlers,
  store: RoomsStore
): ProcessCommand {
  const queue = fastq<unknown, CommandJob, ProcessCommandResult>(jobHandler, 1);

  checkCommandHandlersForStructure(commandHandlers);

  const validateCmd: CommandValidator = commandSchemaValidatorFactory({
    ...getSchemasFromRealCommandHandlers(commandHandlers),
    command: baseCommandSchema
  });

  const validateRoom = roomSchemaValidatorFactory();

  /**
   *  The command processor handles incoming commands.
   *  (is asynchronous - returns a Promise)
   *  For every command the following steps are done.
   *
   *  1. Validation {@link validate}
   *  2. Find matching command handler {@link findMatchingCommandHandler}
   *  3. Load room {@link logCommand}
   *  4. Precondition check {@link preConditions}
   *  5. Handle Command  {@link handle}
   *  6. Apply events {@link applyEvents}
   *  7. Store room {@link saveRoomBackToStore}
   *
   *  Every step can throw an error which will reject the promise.
   *
   *  @param command The command message as received from the client (untrusted, will be validated)
   *  @param userId The id of the user that sent the command
   *  @param authenticatedUser The name of the user as authenticated by a proxy in front of Poinz (if any)
   *  @returns Promise that resolves to a list of events that were produced by this command. (they are already applied to the room state)
   */
  return function processCommand(command, userId, authenticatedUser) {
    if (!userId) {
      throw new Error('Fatal! socketServer has to provide userId!');
    }

    /**
     * In a scenario where two commands for the same room arrive only a few ms apart, both command handlers
     * would receive the same room object from the store. the second command would override the state manipulations of the first.
     *
     * This is why we push incoming commands into a queue. Commands will be handled in sequence.
     */
    return new Promise((resolve, reject) =>
      queue.push({command, userId, authenticatedUser}, (err, result) => {
        if (err) {
          reject(err);
        } else if (result) {
          resolve(result);
        } else {
          reject(new Error('Fatal! command processing did not produce a result!'));
        }
      })
    );
  };

  /**
   * queue job handler
   *
   * @param job
   * @param proceed function to proceed the queue (handle the next job/command)
   */
  async function jobHandler(job: CommandJob, proceed: fastq.done<ProcessCommandResult>) {
    const {userId, authenticatedUser} = job;
    const rawCommand = sanitizeRoomId(job.command);

    logCommand(rawCommand, userId);

    let result: ProcessCommandResult;
    try {
      // sequencially invoke one step after another. wait for each single step to resolve, before proceeding

      // 1.
      validate(rawCommand);
      const command = rawCommand; // from here on, the command is known to be valid
      // 2.
      const handler = findMatchingCommandHandler(command);
      // 3.
      const room = await loadRoom(command, handler);
      // 4.
      preConditions(handler, room, command, userId);
      // 5.
      const {eventHandlingQueue, eventsToSend} = handle(
        handler,
        room,
        command,
        userId,
        authenticatedUser
      );
      // 6.
      const updatedRoom = applyEvents(room, eventHandlingQueue);
      // 7.
      await saveRoomBackToStore(updatedRoom);

      result = {
        producedEvents: eventsToSend,
        room: asRoom(updatedRoom)
      };
    } catch (err) {
      proceed(toError(err)); // pass error object and proceed with next job in queue
      return;
    }

    logEvents(userId, result, rawCommand.id);

    proceed(null, result); // proceed with next job in queue
  }

  /**
   * 1. Validate incoming command (syntactically, against schema)
   */
  function validate(cmd: RawCommand): asserts cmd is AnyCommand {
    validateCmd(cmd);
  }

  /**
   * 2. Find matching command handler according to command name.
   * */
  function findMatchingCommandHandler(cmd: AnyCommand): CommandHandler {
    const handler = getCommandHandler(cmd.name);

    if (!handler) {
      throw new Error(`No command handler found for ${cmd.name}`);
    }
    return handler;
  }

  /**
   * Looks up the handler for a command name.
   *
   * The type of the handler depends on the command name (see {@link CommandHandlers}), which is only known at runtime here:
   * TypeScript cannot correlate the union of all handlers with the union of all commands.
   * Thus, we widen "N" to all command names: the returned handler accepts any command. This is safe, since the command was validated
   * against the schema of exactly this handler (see step 1), i.e. a command named "X" always arrives at the handler of "X".
   */
  function getCommandHandler<N extends CommandName>(name: N): CommandHandler<N> | undefined {
    return commandHandlers[name];
  }

  /**
   * 3. Load Room object by command.roomId
   *
   * By Default, a room object must exist in the store that matches the given roomId in the command.
   * For some commands, it is valid that no matching room must exist. Then an "empty" room with the given roomId is created.
   * Command handlers must specify this with "canCreateRoom:true"
   *
   * @returns {Promise} returns a promise that resolves as soon as the room was successfully loaded
   */
  async function loadRoom(cmd: AnyCommand, handler: CommandHandler): Promise<Room | PristineRoom> {
    // try loading the room by its id
    const room = await store.getRoomById(cmd.roomId);
    if (room) {
      return room;
    }

    // room does not yet exist. if handler allows it, we create it.
    if (!handler.canCreateRoom) {
      throw new Error(`Command "${cmd.name}" only wants to get handled for an existing room!`);
    }

    // command is allowed to create new room.
    return {
      id: cmd.roomId,
      pristine: true
    };
  }

  /**
   * 4. Run command preconditions which are defined in commandHandlers.
   * Preconditions receive the room, the command and the userId and can do some semantic checks.
   */
  function preConditions(
    handler: CommandHandler,
    room: Room | PristineRoom,
    cmd: AnyCommand,
    userId: string
  ): void {
    try {
      if (!handler.skipUserIdRoomCheck) {
        // this check is important. only after a user joined a room, he can issue commands against that room.
        // for password protected rooms, the token is only validated on joinRoom command - not on all subsequent commands
        throwIfUserIdNotFoundInRoom(asRoom(room), userId);
      }

      if (handler.preCondition) {
        handler.preCondition(asRoom(room), cmd, userId);
      }
    } catch (pcError) {
      throw new PreconditionError(toError(pcError), cmd);
    }
  }

  /**
   *  5. Handle the command by invoking the handler function.
   *  The handler function receives the room and the command.
   *  The handler function produces events
   */
  function handle(
    handler: CommandHandler,
    room: Room | PristineRoom,
    cmd: AnyCommand,
    userId: string,
    authenticatedUser?: string
  ): {eventHandlingQueue: RoomUpdate[]; eventsToSend: ProducedEvent[]} {
    const eventHandlingQueue: RoomUpdate[] = [];
    const eventsToSend: ProducedEvent[] = [];

    /**
     * called from command handlers: pushEvent('someEvent', payload)
     * If "restricted" is true, the event will later only be emitted to the sending user (i.e. the socket that sent the correlating command) - not the whole room.
     */
    const pushEvent: PushEvent = (eventName, eventPayload, restricted = false) => {
      const eventHandler = eventHandlers[eventName];
      if (!eventHandler) {
        throw new Error('Cannot push unknown event ' + eventName);
      }

      // events are handled sequentially since events most often update the state of the room ("are applied to the room")
      eventHandlingQueue.push((currentRoom) => {
        const updatedRoom = eventHandler(asRoom(currentRoom), eventPayload, userId);

        if (!updatedRoom) {
          throw new Error(
            `Fatal error: Event Handlers must return the room object! event "${eventName}"`
          );
        }

        if (updatedRoom === currentRoom) {
          throw new Error(
            `Fatal error: Event Handlers must not return same room object! event "${eventName}"`
          );
        }

        /** make sure to not send a "password" property to the client **/
        Reflect.deleteProperty(eventPayload, 'password');

        // build the event object that is sent back to clients
        // "as": TypeScript cannot correlate the generic event name with the matching payload to one member of the ProducedEvent union
        const producedEvent = {
          id: uuid(),
          userId, // which user triggered the command / is "responsible" for the event
          correlationId: cmd.id,
          name: eventName,
          roomId: updatedRoom.id,
          restricted: restricted || undefined,
          payload: eventPayload
        } as ProducedEvent;
        eventsToSend.push(producedEvent);

        return updatedRoom;
      });
    };

    // invoke the command handler function
    handler.fn(pushEvent, room, cmd, userId, authenticatedUser);

    return {eventHandlingQueue, eventsToSend};
  }

  /**
   * 6. Apply events to the room.
   * Events modify the room state.
   * All produced events are applied in-order.
   */
  function applyEvents(room: Room | PristineRoom, eventHandlingQueue: RoomUpdate[]) {
    return eventHandlingQueue.reduce<Room | PristineRoom>(
      (currentRoom, evtHandler) => evtHandler(currentRoom),
      room
    );
  }

  /**
   *  7. Store modified room object
   *  Command was processed successfully and all produced events were applied and modified the room object.
   *  Now validate and store the new state.
   *
   *  @returns {Promise} returns a promise that resolves as soon as the room is stored
   */
  async function saveRoomBackToStore(room: Room | PristineRoom): Promise<void> {
    const roomToStore = asRoom(room);
    roomToStore.lastActivity = Date.now();
    roomToStore.markedForDeletion = false;

    validateRoom(roomToStore);

    await store.saveRoom(roomToStore);
  }
}

/**
 * remove whitespaces and (url encoded) %20 from roomId on given command and replace them with dashes.
 * This is done "very early" when handling a command. before the command even is validated.
 *
 * @param command
 * @return the same command object, with a sanitized roomId
 */
export function sanitizeRoomId<T extends RawCommand>(command: T): T {
  if (!command || !command.roomId) {
    return command;
  }

  const rawCommand: RawCommand = command;
  const roomId = rawCommand.roomId;
  if (typeof roomId === 'string') {
    rawCommand.roomId = roomId.replace(/ /g, '-').replace(/%20/g, '-');
  }

  return command;
}

/**
 * The command processor creates a "pristine" placeholder room for commands that may create rooms (see "canCreateRoom" on command handlers).
 * Preconditions, event handlers and the store are typed to work on real rooms. But (as before the typing) they might receive the placeholder,
 * e.g. the "roomCreated" event handler replaces the placeholder with a real room. Thus, this widening is needed here.
 */
const asRoom = (room: Room | PristineRoom): Room => room as Room;

const toError = (err: unknown): Error => (err instanceof Error ? err : new Error(String(err)));

function checkCommandHandlersForStructure(cmdHandlers: CommandHandlers): void {
  // the handlers are checked for their runtime structure: no assumptions about their types here
  const checkSingleCmdHandlerForStructure = (
    handlerEntry: [string, {schema?: unknown; fn?: unknown}]
  ) => {
    if (!handlerEntry[1].schema) {
      throw new Error(`Fatal error: CommandHandler "${handlerEntry[0]}" does not define "schema"!`);
    }
    if (
      typeof handlerEntry[1].schema !== 'object' ||
      handlerEntry[1].schema.constructor !== Object
    ) {
      throw new Error(
        `Fatal error: "schema" on commandHandler "${handlerEntry[0]}" must be an object!`
      );
    }

    if (!handlerEntry[1].fn || !(handlerEntry[1].fn instanceof Function)) {
      throw new Error(
        `Fatal error: "fn" on commandHandler "${handlerEntry[0]}" must be a function!`
      );
    }
  };

  Object.entries(cmdHandlers).forEach(checkSingleCmdHandlerForStructure);
}

function logCommand(command: RawCommand, userId: string): void {
  if (LOGGER.isLevelEnabled('debug')) {
    LOGGER.debug(
      `HANDLING COMMAND user=${userId} room=${command.roomId} commandName=${command.name} commandId=${command.id}`,
      command
    );
  } else if (LOGGER.isLevelEnabled('info')) {
    LOGGER.info(
      `HANDLING COMMAND user=${userId} room=${command.roomId} commandName=${command.name} commandId=${command.id}`
    );
  }
}

function logEvents(userId: string, result: ProcessCommandResult, correlationId: unknown): void {
  if (LOGGER.isLevelEnabled('debug')) {
    LOGGER.debug(
      `PRODUCED EVENTS  user=${userId} room=${result.room.id}` +
        result.producedEvents.map((e) => e.name).join(', '),
      result.producedEvents,
      `correlationId=${correlationId}`
    );
  } else if (LOGGER.isLevelEnabled('info')) {
    LOGGER.info(
      `PRODUCED EVENTS  user=${userId} room=${result.room.id}  ` +
        result.producedEvents.map((e) => e.name).join(', ') +
        `  correlationId=${correlationId}`
    );
  }
}

class PreconditionError extends Error {
  constructor(err: Error, cmd: AnyCommand) {
    super(`Precondition Error during "${cmd.name}": ${err.message}`);
    this.stack = err.stack;
    this.name = this.constructor.name;
  }
}
