import type {JsonSchema} from 'tv4';
import type {
  Command,
  CommandName,
  EventName,
  EventPayloadMap,
  PristineRoom,
  Room,
  RoomPassword
} from '@poinz/shared';

/**
 * Server-internal contracts shared by the command processor, the command handlers, the event handlers and the rooms store.
 * (The wire protocol and domain model live in the "@poinz/shared" package.)
 */

/**
 * Called from command handlers: `pushEvent('someEvent', payload)`
 * If `restricted` is true, the event will later only be emitted to the sending user (i.e. the socket that sent the correlating command) - not the whole room.
 */
export type PushEvent = <N extends Exclude<EventName, 'commandRejected'>>(
  eventName: N,
  eventPayload: EventPayloadMap[N],
  restricted?: boolean
) => void;

export interface CommandHandler<N extends CommandName = CommandName> {
  /** set to true -> this command is allowed to create a new room object. see commandProcessor:loadRoom() */
  canCreateRoom?: boolean;
  /** set to true -> will not check whether userId is part of the room. see commandProcessor:preConditions() */
  skipUserIdRoomCheck?: boolean;
  /** tv4 validation schema. Must reference the base schema via `$ref: 'command'` */
  schema: JsonSchema;
  preCondition?: (room: Room, command: Command<N>, userId: string) => void;
  /**
   * Declared with method syntax (bivariant parameters) on purpose: handlers without `canCreateRoom` always receive an existing `Room`
   * (see commandProcessor:loadRoom()) and may declare their `room` parameter as such, only room-creating handlers must narrow `Room | PristineRoom`.
   */
  fn(
    pushEvent: PushEvent,
    room: Room | PristineRoom,
    command: Command<N>,
    userId: string,
    authenticatedUser?: string
  ): void;
}

/**
 * The server-internal payload of the "passwordSet" event. The shared (client facing) payload is empty:
 * the commandProcessor removes the "password" property before the event is sent to clients.
 */
export interface PasswordSetInternalPayload {
  password: RoomPassword;
}

export type CommandHandlers = {[N in CommandName]: CommandHandler<N>};

/**
 * An event handler applies an event payload to a room and returns the NEW room object (never mutates / returns the same object).
 */
export type EventHandler<N extends Exclude<EventName, 'commandRejected'>> = (
  room: Room,
  eventPayload: EventPayloadMap[N],
  userId: string
) => Room;

export type EventHandlers = {[N in Exclude<EventName, 'commandRejected'>]: EventHandler<N>};

/*
 * ---- Contracts of the command processor, the rooms store and the socket handling ----
 */
import type winston from 'winston';
import type {AnyPoinzEvent, CommandRejectedEvent} from '@poinz/shared';

/**
 * The logger returned by `getLogger()`
 */
export type Logger = winston.Logger;

/**
 * An event as it is produced by a command (i.e. any event except the special "commandRejected" event).
 */
export type ProducedEvent = Exclude<AnyPoinzEvent, CommandRejectedEvent>;

/**
 * A command message exactly as it was received from the wire. It is untrusted and not (yet) validated:
 * every property might be missing or have another type than expected.
 * After validation against the command schemas (see validation/schemaValidators.ts), it can be treated as `AnyCommand`.
 */
export interface RawCommand {
  id?: unknown;
  userId?: unknown;
  name?: unknown;
  roomId?: unknown;
  payload?: unknown;
}

/**
 * The result of successfully processing one command.
 */
export interface ProcessCommandResult {
  /** The events that were produced by the command (already applied to the room) */
  producedEvents: ProducedEvent[];
  /** The room after the events were applied (and stored) */
  room: Room;
}

/**
 * The function returned by the command processor factory. Resolves with the result, or rejects if the command could not be processed
 * (unknown command, invalid structure, failing precondition, etc.)
 *
 * @param command The command message as received from the client
 * @param userId The id of the user that sent the command
 * @param authenticatedUser The name of the user as authenticated by a proxy in front of Poinz (if any)
 */
export type ProcessCommand = (
  command: RawCommand,
  userId: string,
  authenticatedUser?: string
) => Promise<ProcessCommandResult>;

/**
 * The result of one run of the rooms store "housekeeping". Both lists contain room ids.
 */
export interface HousekeepingResult {
  markedForDeletion: string[];
  deleted: string[];
}

/**
 * The rooms store: either in-memory or persistent.
 * Rooms that are passed to / returned from a store are plain, "detached" objects.
 */
export interface RoomsStore {
  /**
   * @param connectionURI The db connection uri (only used by the persistent store, which requires it)
   */
  init(connectionURI?: string): Promise<void>;
  close(): Promise<void>;
  /** saves the given room object (replaces an already existing room with the same id) */
  saveRoom(room: Room): Promise<void>;
  /** returns a room by its id. undefined if no such room exists */
  getRoomById(roomId: string): Promise<Room | undefined>;
  /** Returns a plain JS object, indexed by the roomIds (id->Room) */
  getRooms(limit: number, offset: number, onlyActive?: boolean): Promise<Record<string, Room>>;
  getTotalRoomCount(onlyActive?: boolean): Promise<number>;
  /** removes old/unused rooms, marks rooms for deletion */
  housekeeping(): Promise<HousekeepingResult>;
  /** a human readable description of the store implementation */
  getStoreType(): string;
}

/**
 * Data that is attached to every socket (`socket.data`)
 */
export interface SocketData {
  /** Name of the user, if authenticated by a proxy in front of Poinz (taken from a request header) */
  authenticatedUser?: string;
}
