import type {AnyPoinzEvent, CommandRejectedEvent, RejectedCommand} from '@poinz/shared';

import uuid from './uuid.js';
import getLogger from './getLogger.js';
import socketRegistryFactory from './socketRegistry.js';
import commandProcessorFactory from './commandProcessor.js';
import commandHandlers, {baseCommandSchema} from './commandHandlers/commandHandlers.js';
import eventHandlers from './eventHandlers/eventHandlers.js';
import type {ProducedEvent, RawCommand, RoomsStore, SocketData} from './types.js';

const LOGGER = getLogger('socketManager');

/**
 * The part of a socket.io socket that the socket manager works with.
 * (Kept minimal, such that the manager is independent of socket.io and can easily be used with mock sockets)
 */
export interface ManagedSocket {
  readonly id: string;
  /** optional only to allow minimal socket mocks. A real socket.io socket always has data. */
  readonly data?: SocketData;
  join(roomId: string): void | Promise<void>;
  emit(eventName: 'event', event: AnyPoinzEvent): unknown;
}

export interface SocketManager {
  handleIncomingCommand(socket: ManagedSocket, msg: unknown): Promise<void>;
  onDisconnect(socket: ManagedSocket): Promise<void>;
}

/**
 *
 * @param store The rooms store
 * @param sendEventToRoom
 * @param removeSocketFromRoomByIds
 */
export default function socketManagerFactory(
  store: RoomsStore,
  sendEventToRoom: (roomId: string, event: AnyPoinzEvent) => void,
  removeSocketFromRoomByIds: (socketId: string, roomId: string) => void
): SocketManager {
  const registry = socketRegistryFactory();

  const commandProcessor = commandProcessorFactory(
    commandHandlers,
    baseCommandSchema,
    eventHandlers,
    store
  );

  return {
    handleIncomingCommand,
    onDisconnect
  };

  /**
   * @param socket
   * @param msg The message as received from the client. Not trusted, will be validated by the command processor.
   */
  async function handleIncomingCommand(socket: ManagedSocket, msg: unknown): Promise<void> {
    const command: RawCommand = typeof msg === 'object' && msg !== null ? msg : {};
    try {
      const userId = getUserIdForMessage(socket.id, command);
      const {producedEvents} = await commandProcessor(
        command,
        userId,
        socket.data?.authenticatedUser
      );

      if (!producedEvents || producedEvents.length < 1) {
        return;
      }

      updateSocketRegistryJoining(userId, producedEvents, socket);

      sendEvents(producedEvents, producedEvents[0].roomId, socket);

      updateSocketRegistryLeavingOrConnectionLost(producedEvents, socket);
      updateSocketRegistryKicking(producedEvents);
    } catch (commandProcessingError) {
      handleCommandProcessingError(commandProcessingError, command, socket);
    }
  }

  /**
   * if produced events contain a "joinedRoom" event, register the socket with the room
   */
  function updateSocketRegistryJoining(
    userId: string,
    producedEvents: ProducedEvent[],
    socket: ManagedSocket
  ) {
    const joinedRoomEvent = getJoinedRoomEvent(producedEvents);
    if (joinedRoomEvent) {
      registry.registerSocketMapping(socket.id, userId, joinedRoomEvent.roomId);

      // also join sockets together in a socket.io "room" , so that we can emit messages to all sockets in that room
      socket.join(joinedRoomEvent.roomId);
    }
  }

  /**
   * if produced events contain a "leftRoom" or "connectionLost" event, remove the socket from the registry
   */
  function updateSocketRegistryLeavingOrConnectionLost(
    producedEvents: ProducedEvent[],
    socket: ManagedSocket
  ) {
    const leftRoomOrConnectionLostEvent = getLeftRoomOrConnectionLostEvent(producedEvents);
    if (leftRoomOrConnectionLostEvent) {
      registry.removeSocketMapping(socket.id);
      removeSocketFromRoomByIds(socket.id, leftRoomOrConnectionLostEvent.roomId);
    }
  }

  function updateSocketRegistryKicking(producedEvents: ProducedEvent[]) {
    const kickedRoomEvent = getKickedRoomEvent(producedEvents);
    if (kickedRoomEvent) {
      // find and remove sockets that match room and userId (for the kicked user, not the kicking user)
      // user could have opened multiple sockets, remove all that match userId and roomId
      const socketIds = registry.removeAllMatchingSocketMappings(
        kickedRoomEvent.payload.userId,
        kickedRoomEvent.roomId
      );
      socketIds.forEach((socketId) => removeSocketFromRoomByIds(socketId, kickedRoomEvent.roomId));
    }
  }

  function getJoinedRoomEvent(producedEvents: ProducedEvent[]) {
    return (producedEvents || []).find((e) => e.name === 'joinedRoom');
  }

  function getLeftRoomOrConnectionLostEvent(producedEvents: ProducedEvent[]) {
    return (producedEvents || []).find((e) => e.name === 'leftRoom' || e.name === 'connectionLost');
  }

  function getKickedRoomEvent(producedEvents: ProducedEvent[]) {
    return (producedEvents || []).find((e) => e.name === 'kicked');
  }

  /**
   * By default, the message contains the userId.
   * only for "joinRoom" the userId can be undefined / not set, then we generate a new userId here
   *
   * @param socketId
   * @param msg
   * @return the userId
   */
  function getUserIdForMessage(socketId: string, msg: RawCommand): string {
    if (msg.userId && typeof msg.userId === 'string') {
      // message provides userId, this is given for most commands.
      return msg.userId;
    }

    if (msg.name === 'joinRoom') {
      // if no userId is given, we expect a "joinRoom" command. This is the only command that can omit the userId.
      const newUserId = uuid();
      LOGGER.info(
        `Creating new userId ${newUserId} for socket ${socketId} joining room=${msg.roomId}`
      );
      return newUserId;
    }

    throw new Error(`Command must provide userId. msg.name=${msg.name}`);
  }

  /**
   * Send produced events to all sockets in room (by default).
   * In special cases, a event is "restricted", these get only sent back to the one user that sent the correlating command.
   *
   * @param producedEvents
   * @param roomId
   * @param socket
   */
  function sendEvents(producedEvents: ProducedEvent[], roomId: string, socket: ManagedSocket) {
    producedEvents.forEach((producedEvent) => {
      if (producedEvent.restricted) {
        socket.emit('event', producedEvent);
      } else {
        sendEventToRoom(roomId, producedEvent);
      }
    });
  }

  /**
   * If command processing failed, we send a "commandRejected" event to the client that issued the command.
   * (not sent to all sockets in the room)
   *
   */
  function handleCommandProcessingError(
    error: unknown,
    rawCommand: RawCommand,
    socket: ManagedSocket
  ) {
    // "as": the rejected command is sent back as it was received. Since it is untrusted, its properties may differ from the declared types
    const command = rawCommand as RejectedCommand;
    const reason = error instanceof Error ? error.message : String(error);

    LOGGER.warn(
      `CMDPROCERR user=${command.userId ? command.userId : 'n/a'} room=${
        command.roomId ? command.roomId : 'n/a'
      }  commandName=${command.name ? command.name : 'n/a'}  ${reason}`
    );

    const commandRejectedEvent: CommandRejectedEvent = {
      restricted: true, // command rejected event is only sent to the one socket that sent the command
      name: 'commandRejected',
      id: uuid(),
      correlationId: command.id,
      roomId: command.roomId,
      payload: {
        command: command,
        reason
      }
    };
    socket.emit('event', commandRejectedEvent);
  }

  /**
   * if the socket is disconnected (e.g. user closed browser tab), we manually produce and handle
   * a "leaveRoom" command that will mark the user as "disconnected".
   */
  async function onDisconnect(socket: ManagedSocket): Promise<void> {
    // socket.rooms is at this moment already emptied (by socket.IO)
    const mapping = registry.getMapping(socket.id);

    if (!mapping) {
      // this happens if user is on landing page, socket was opened, then user leaves - socket disconnects, user never joined a room. Perfectly fine.
      return;
    }

    const {userId, roomId} = mapping;

    if (registry.isLastSocketForUserId(userId)) {
      // we trigger a "leaveRoom" command
      const leaveRoomCommand = {
        id: uuid(),
        roomId: roomId,
        userId,
        name: 'leaveRoom',
        payload: {
          connectionLost: true // user did not send "leaveRoom" command. But connection was lost (e.g. browser closed)
        }
      };
      await handleIncomingCommand(socket, leaveRoomCommand);
    } else {
      // we have another socket mapped for that userId (e.g. multiple tabs open)
      // just remove the mapping for this socketId
      registry.removeSocketMapping(socket.id);
    }
  }
}
