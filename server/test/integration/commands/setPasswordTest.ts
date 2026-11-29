import {findEvent, prepOneUserInOneRoom} from '../../testUtils.js';
import uuid from '../../../src/uuid.js';
import {hashRoomPassword} from '../../../src/auth/roomPasswordService.js';

// the shared event payloads do not declare a "password" property (it must never be sent to clients). We read it as untyped record, to assert it is absent.
const payloadAsRecord = (obj: object): Record<string, unknown> => ({...obj});

test('Should produce passwordSet event for room without pw', async () => {
  const {processor, roomId, userId} = await prepOneUserInOneRoom();

  const commandId = uuid();
  const {producedEvents, room} = await processor(
    {
      id: commandId,
      roomId: roomId,
      name: 'setPassword',
      payload: {
        password: 'this-is-mynewpassword'
      }
    },
    userId
  );

  expect(producedEvents).toMatchEvents(commandId, roomId, 'passwordSet');

  const pwSetEvent = findEvent(producedEvents, 'passwordSet');

  expect(payloadAsRecord(pwSetEvent.payload).password).toBeUndefined(); // do not publish passwords to clients!
  expect(pwSetEvent.userId).toEqual(userId);

  expect(room.password?.hash).toBeDefined();
  expect(room.password?.salt).toBeDefined();
});

test('Should produce passwordSet event for room without pw, LONG password', async () => {
  const {processor, roomId, userId} = await prepOneUserInOneRoom();

  const commandId = uuid();
  const {producedEvents} = await processor(
    {
      id: commandId,
      roomId: roomId,
      name: 'setPassword',
      payload: {
        password: 'b'.repeat(500)
      }
    },
    userId
  );

  expect(producedEvents).toMatchEvents(commandId, roomId, 'passwordSet');
});

test('Should produce passwordSet event for room with pw already set (override old pw)', async () => {
  const {processor, roomId, userId, mockRoomsStore} = await prepOneUserInOneRoom();

  const prevSetPw = hashRoomPassword('some-previously-set-pw');
  mockRoomsStore.manipulate((room) => {
    room.password = prevSetPw;
    return room;
  });

  const commandId = uuid();
  const {producedEvents, room} = await processor(
    {
      id: commandId,
      roomId: roomId,
      name: 'setPassword',
      payload: {
        password: 'this-is-mynewpassword'
      }
    },
    userId
  );

  expect(producedEvents).toMatchEvents(commandId, roomId, 'passwordSet');

  const pwSetEvent = findEvent(producedEvents, 'passwordSet');

  expect(payloadAsRecord(pwSetEvent.payload).password).toBeUndefined(); // do not publish passwords to clients!
  expect(pwSetEvent.userId).toEqual(userId);

  expect(room.password?.hash).toBeDefined();
  expect(room.password?.hash).not.toEqual(prevSetPw.hash);

  expect(room.password?.salt).toBeDefined();
  expect(room.password?.salt).not.toEqual(prevSetPw.salt);
});

test('Should produce passwordCleared event for room with pw already set and empty pw in command payload', async () => {
  const {processor, roomId, userId, mockRoomsStore} = await prepOneUserInOneRoom();

  const prevSetPw = hashRoomPassword('some-previously-set-pw');
  mockRoomsStore.manipulate((room) => {
    room.password = prevSetPw;
    return room;
  });

  const commandId = uuid();
  const {producedEvents, room} = await processor(
    {
      id: commandId,
      roomId: roomId,
      name: 'setPassword',
      payload: {
        // password property omitted
      }
    },
    userId
  );

  expect(producedEvents).toMatchEvents(commandId, roomId, 'passwordCleared');

  const passwordClearedEvent = findEvent(producedEvents, 'passwordCleared');

  expect(payloadAsRecord(passwordClearedEvent.payload).password).toBeUndefined(); // do not publish passwords to clients!
  expect(passwordClearedEvent.userId).toEqual(userId);

  expect(payloadAsRecord(passwordClearedEvent).password).toBeUndefined();

  expect(room.password).toBeUndefined();
});
