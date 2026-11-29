/**
 * Typed event maps for the websocket connection (socket.io). Compatible with the generic parameters of socket.io's `Server`, `Socket` (client and server side).
 */
import type {AnyCommand} from './commands.js';
import type {AnyPoinzEvent} from './events.js';

/**
 * Socket events that are sent by the client and received by the server.
 * The server cannot trust the content of the message: it is validated (and rejected with a "commandRejected" event, if invalid).
 */
export interface ClientToServerEvents {
  /**
   * A client sends a command
   */
  command: (command: AnyCommand) => void;
}

/**
 * Socket events that are sent by the server and received by clients.
 */
export interface ServerToClientEvents {
  /**
   * The server sends an event, either to all clients in a room or (for restricted events and "commandRejected") to one client only.
   */
  event: (event: AnyPoinzEvent) => void;
}
