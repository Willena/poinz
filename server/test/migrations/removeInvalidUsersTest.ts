import uuid from '../../src/uuid.js';
import initDb from './db.js';
import {findRoomById, usersAsArray, throwIfBulkWriteResultInvalid} from './migrationTestUtil.js';
import {up} from '../../migrations/20201019095546-remove-invalid-users.js';

test('DBMIGRATION: remove users without "id" (up)', async () => {
  const [db, roomz] = await initDb();

  const roomId = uuid();
  const preRoom = {
    id: roomId,
    users: [
      {
        id: uuid(),
        avatar: 0,
        username: 'valid'
      },
      {
        /* id missing */
        disconnecte: false
      }
    ]
  };
  await roomz.insertOne(preRoom);

  // migrate "up"
  const bWriteResult = await up(db);
  throwIfBulkWriteResultInvalid(bWriteResult);

  const room = await findRoomById(roomz, roomId);

  // "users" is now stripped of the invalid user
  expect(Array.isArray(room.users)).toBe(true);
  expect(usersAsArray(room).length).toBe(1);
  expect(usersAsArray(room)[0]).toMatchObject(preRoom.users[0]);

  expect(room.stories).toBeUndefined(); // "stories" untouched (preRoom has none)
});

test('DBMIGRATION: room with only valid users (up)', async () => {
  const [db, roomz] = await initDb();

  const roomId = uuid();
  const preRoomOne = {
    id: roomId,
    users: [
      {
        id: uuid(),
        avatar: 0,
        username: 'valid'
      },
      {
        id: uuid(),
        avatar: 0,
        username: 'also valid',
        disconnected: false,
        email: 'some.email@test.de',
        emailHas: 'wouldbethehash'
      }
    ]
  };

  const roomIdTwo = uuid();
  const preRoomTwo = {
    id: roomIdTwo,
    users: [
      {
        id: uuid(),
        avatar: 0,
        username: 'valid'
      },
      {
        /* id missing */
        avatar: 0,
        disconnected: false
      }
    ]
  };
  await roomz.insertOne(preRoomOne);
  await roomz.insertOne(preRoomTwo);

  // migrate "up"
  const bWriteResult = await up(db);
  throwIfBulkWriteResultInvalid(bWriteResult);

  const roomOne = await findRoomById(roomz, roomId);
  const roomTwo = await findRoomById(roomz, roomIdTwo);

  // "users" in room two is now stripped of the invalid user
  expect(usersAsArray(roomTwo).length).toBe(1);
  expect(usersAsArray(roomTwo)[0]).toMatchObject(preRoomTwo.users[0]);

  // "users" in room one is still the same
  expect(usersAsArray(roomOne).length).toBe(2);
  expect(roomOne.users).toMatchObject(preRoomOne.users);
});
