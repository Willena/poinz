import log from 'loglevel';
import {io} from 'socket.io-client';
import type {Socket} from 'socket.io-client';
import type {
  AnyCommand,
  AnyPoinzEvent,
  ClientToServerEvents,
  ServerToClientEvents
} from '@poinz/shared';

import uuid from '../services/uuid';
import appConfig from '../services/appConfig';
import {COMMAND_SENT} from './actions/commandActions';
import type {AppDispatch, OutgoingCommand} from './types';

/**
 * The Hub is our interface between the websocket connection and the app
 */
export interface Hub {
  /**
   * Register the handler for backend events that are received over the websocket
   */
  onEvent: (onEventCb: (event: AnyPoinzEvent) => void) => void;
  /**
   * Register the handler that is invoked when the websocket connection is established
   */
  onConnect: (onConnectCb: () => void) => void;
  /**
   * Sends a given command to the backend over the websocket connection.
   * Generates the id of the command, adds userId and roomId (from the current state), if not given.
   */
  sendCommand: (command: OutgoingCommand) => void;
}

interface CommandEmitter {
  emit: (event: 'command', command: AnyCommand) => unknown;
}

/**
 * The Hub  is our interface between the websocket connection and the app
 * - Can send commands over the websocket
 * - Receives backend events from the websocket
 *
 * @param dispatch The redux dispatch function
 * @param getUserId Callback that provides the current userId (if any)
 * @param getRoomId Callback that provides the current roomId (if any)
 * @return a/the Hub instance
 */
export default function hubFactory(
  dispatch: AppDispatch,
  getUserId: () => string | undefined,
  getRoomId: () => string | undefined
): Hub {
  let ioInstance: CommandEmitter;
  let onEventHandler: ((event: AnyPoinzEvent) => void) | undefined;
  let onConnectHandler: (() => void) | undefined;

  if (appConfig.env === 'test') {
    // during test, there is no browser. thus we cannot instantiate socket.io!
    ioInstance = {
      emit: () => {}
    };
  } else {
    const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io();
    ioInstance = socket;
    socket.on('connect', () => {
      log.info('socket connected to server');
      onConnectHandler?.();
    });
    socket.on('disconnect', () => log.info('socket from server disconnected'));
    socket.on('event', (ev) => {
      debugReceivedEvent(ev);
      onEventHandler?.(ev);
    });
  }

  return {
    onEvent,
    onConnect,
    sendCommand
  };

  function onEvent(onEventCb: (event: AnyPoinzEvent) => void) {
    onEventHandler = onEventCb;
  }

  function onConnect(onConnectCb: () => void) {
    onConnectHandler = onConnectCb;
  }

  function sendCommand(outgoingCommand: OutgoingCommand) {
    // "roomId" is only undefined if we did not join a room yet. In this case, only "joinRoom" (which carries its own roomId) is sent.
    const command = {
      ...outgoingCommand,
      id: uuid(),
      userId: outgoingCommand.userId || getUserId(),
      roomId: outgoingCommand.roomId || getRoomId()
    } as AnyCommand;

    ioInstance.emit('command', command);

    debugSentCommand(command);

    dispatch({
      type: COMMAND_SENT,
      command
    });
  }
}

function debugSentCommand(command: AnyCommand) {
  if (log.getLevel() > log.levels.DEBUG) {
    return;
  }

  console.groupCollapsed('%c %s', 'color:#2b827b', command.name);
  console.dir(command);
  console.groupEnd();
}

function debugReceivedEvent(ev: AnyPoinzEvent) {
  if (log.getLevel() > log.levels.DEBUG) {
    return;
  }

  console.groupCollapsed('%c %s', 'color:#2b4e82', ev.name);
  console.dir(ev);
  console.groupEnd();
}
