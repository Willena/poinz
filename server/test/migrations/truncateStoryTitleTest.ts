import uuid from '../../src/uuid.js';
import initDb from './db.js';
import {
  findRoomById,
  usersAsArray,
  storiesAsArray,
  throwIfBulkWriteResultInvalid
} from './migrationTestUtil.js';
import {up} from '../../migrations/20201019113504-truncate-story-title.js';

test('DBMIGRATION: truncate story title if longer than 1000 chars (up)', async () => {
  const [db, roomz] = await initDb();

  const roomId = uuid();
  const preRoom = {
    id: roomId,
    users: [
      {
        id: uuid(),
        avatar: 0,
        username: 'John'
      }
    ],
    stories: [
      {
        id: uuid(),
        title: 'this is a valid story title'
      },
      {
        id: uuid(),
        title: '-'.repeat(1001),
        description: 'untouched...'
      }
    ]
  };
  await roomz.insertOne(preRoom);

  // migrate "up"
  const bWriteResult = await up(db);
  throwIfBulkWriteResultInvalid(bWriteResult);

  const room = await findRoomById(roomz, roomId);

  // "stories" array still contains both stories
  expect(Array.isArray(room.stories)).toBe(true);
  expect(storiesAsArray(room).length).toBe(2);
  expect(storiesAsArray(room)[0]).toMatchObject(preRoom.stories[0]);
  expect(storiesAsArray(room)[1]).toMatchObject({
    title: '-'.repeat(1000),
    description: 'untouched...'
  });

  expect(Array.isArray(room.users)).toBe(true);
  expect(usersAsArray(room).length).toBe(1);
});
