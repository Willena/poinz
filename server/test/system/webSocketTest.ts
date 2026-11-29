import socketIoClient from 'socket.io-client';
import type {Socket} from 'socket.io-client';
import type {ServerToClientEvents} from '@poinz/shared';
import {faker} from '@faker-js/faker';

import uuid from '../../src/uuid.js';
import poinzSocketClientFactory from './poinzSocketClient.js';
import {expectEvent} from './systemTestUtils.js';

/**
 * NOTE: for these tests, the Poinz server must be running
 * at localhost:3000
 */
const backendUrl = 'http://localhost:3000';

/**
 * This test sends a command with a name that does not exist (and that is therefore not part of the "AnyCommand" type in "@poinz/shared").
 */
interface UntrustedClientToServerEvents {
  command: (command: {id: string; name: string; userId: string; payload: object}) => void;
}

type UntrustedSocket = Socket<ServerToClientEvents, UntrustedClientToServerEvents>;

let socket: UntrustedSocket | undefined;

afterEach(() => {
  if (socket) {
    socket.disconnect();
  }
});

test('should accept websocket connections', (done) => {
  const newSocket: UntrustedSocket = socketIoClient(backendUrl);
  socket = newSocket;
  newSocket.on('connect', () => done());
});

test('should handle command messages on websocket connections', (done) => {
  const newSocket: UntrustedSocket = socketIoClient(backendUrl);
  socket = newSocket;

  const commandId = uuid();

  newSocket.on('event', (msg) => {
    expect(msg).toBeDefined();
    expect(msg.name).toEqual('commandRejected');
    expect(msg.correlationId).toEqual(commandId);
    expect(expectEvent(msg, 'commandRejected').payload.reason).toEqual(
      'Command validation Error during "unknownCommand": Cannot validate command, no matching schema found for "unknownCommand"!'
    );
    done();
  });

  newSocket.on('connect', () =>
    newSocket.emit('command', {
      id: commandId,
      name: 'unknownCommand',
      userId: uuid(),
      payload: {}
    })
  );
});

// we don't want to test all our commands + events here.
// instead assert one roundtrip -> send valid command -> receive expected events
// command handling for all commands is tested in unit tests (see test/unit/commands)
test('should handle a valid command', async () => {
  const client = poinzSocketClientFactory(backendUrl);

  const roomId = uuid();
  const firstUserId = uuid();

  const receivedEvents = await client.cmdAndWait(
    client.cmds.joinRoom(roomId, firstUserId, faker.person.firstName()),
    3
  );
  client.disconnect();

  expect(receivedEvents[0].name).toBe('roomCreated');
  expect(receivedEvents[0].userId).toBeDefined();
  expect(receivedEvents[1].name).toBe('joinedRoom');
  expect(receivedEvents[1].userId).toBe(firstUserId);
  expect(expectEvent(receivedEvents[1], 'joinedRoom').payload.users).toBeDefined();
});
