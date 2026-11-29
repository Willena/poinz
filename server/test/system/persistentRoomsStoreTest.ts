import uuid from '../../src/uuid.js';
import persistentRoomsStore from '../../src/store/persistentRoomsStore.js';
import {MongoClient} from 'mongodb';
import type {Room} from '@poinz/shared';

const LOCAL_MONGODB_CONNECTION_URI = 'mongodb://localhost:27017';
const LOCAL_MONGODB_TEST_DB_NAME = 'poinz_integration_test';

/**
 * The rooms store does not validate the rooms it saves. These tests save incomplete rooms (only the properties that are relevant for the respective test, plus some "other" data).
 */
interface TestRoom {
  id: string;
  users: unknown;
  other?: string;
  additional?: string;
  description?: string;
  created?: number;
  lastActivity?: number;
  markedForDeletion?: boolean;
}

function saveTestRoom(testRoom: TestRoom): Promise<void> {
  return persistentRoomsStore.saveRoom(testRoom as Room);
}

async function getTestRoom(roomId: string): Promise<TestRoom | undefined> {
  return (await persistentRoomsStore.getRoomById(roomId)) as TestRoom | undefined;
}

/**
 * to purge the test-db before each test.
 * we do it here, we don't want to have a collection.deleteMany{} in production code
 * @return {Promise<void>}
 */
async function connectToDbDirectlyAndClearRoomsCollection() {
  let clientInstance = new MongoClient(
    LOCAL_MONGODB_CONNECTION_URI + '/' + LOCAL_MONGODB_TEST_DB_NAME,
    {
      serverSelectionTimeoutMS: 4000
    }
  );

  clientInstance = await clientInstance.connect();
  const dbInstance = clientInstance.db(); // connection string contains db name
  await dbInstance.command({ping: 1});
  const roomsCollection = dbInstance.collection('rooms');
  await roomsCollection.deleteMany({});
}

describe('initialization', () => {
  test('should connect to running mongoDB instance', async () => {
    await persistentRoomsStore.init(
      LOCAL_MONGODB_CONNECTION_URI + '/' + LOCAL_MONGODB_TEST_DB_NAME
    );

    await persistentRoomsStore.close();
  });

  test('should reject with connectionURI that points to a nonexisting mongoDB instance', async () => {
    return expect(
      persistentRoomsStore.init('mongodb://localhost:62222/' + LOCAL_MONGODB_TEST_DB_NAME)
    ).rejects.toThrow(
      /Could not connect to persistent Storage mongodb:\/\/localhost:62222\/poinz_integration_test/
    );
  }, 10000);

  test('should reject with missing connectionURI in config', async () => {
    return expect(persistentRoomsStore.init('')).rejects.toThrow(/Please provide "connectionURI"/);
  });
});

describe('save, update and fetch', () => {
  beforeEach(async () => {
    await connectToDbDirectlyAndClearRoomsCollection();
  });

  beforeAll(async () => {
    await persistentRoomsStore.init(
      LOCAL_MONGODB_CONNECTION_URI + '/' + LOCAL_MONGODB_TEST_DB_NAME
    );
  });

  afterAll(async () => {
    await persistentRoomsStore.close();
  });

  test('should save and get room back', async () => {
    const roomObject = {
      id: uuid(),
      users: {},
      other: 'data'
    };
    await saveTestRoom(roomObject);

    const retrievedRoom = await getTestRoom(roomObject.id);

    expect(retrievedRoom).toBeDefined();
    expect(retrievedRoom?.id).toBe(roomObject.id);
    expect(Object.prototype.hasOwnProperty.call(retrievedRoom, '_id')).toBe(false);
  });

  test('should resolve to undefined if room with given id does not exist', async () => {
    const retrievedRoom = await getTestRoom('no-room-has-this-id');

    expect(retrievedRoom).toBeUndefined();
  });

  test('should save twice (update) and get room back', async () => {
    const roomObject = {
      id: uuid(),
      users: {},
      other: 'data'
    };
    await saveTestRoom(roomObject);

    // now call saveRoom() again with a new object that has the same "id"
    const roomObjectModified = {
      ...roomObject,
      additional: '....data...'
    };
    await saveTestRoom(roomObjectModified);

    const retrievedRoom = await getTestRoom(roomObject.id);

    expect(retrievedRoom).toBeDefined();
    expect(retrievedRoom?.id).toBe(roomObject.id);
    expect(retrievedRoom?.other).toBe('data');
    expect(retrievedRoom?.additional).toBe('....data...');
  });

  test('should return Rooms', async () => {
    const roomObject = {
      id: uuid(),
      users: []
    };
    await saveTestRoom(roomObject);

    const allRooms = await persistentRoomsStore.getRooms(5000, 0, false);

    expect(allRooms).toBeDefined();
    expect(Object.values(allRooms).length).toBe(1);

    const matchingRoomFromMap = allRooms[roomObject.id];
    expect(matchingRoomFromMap).toBeDefined();
    expect(matchingRoomFromMap.id).toBe(roomObject.id);
  });

  test('should return Rooms paginated', async () => {
    const roomObjectOne = {
      id: uuid(),
      users: []
    };
    const roomObjectTwo = {
      id: uuid(),
      users: []
    };
    const roomObjectThree = {
      id: uuid(),
      users: []
    };
    await saveTestRoom(roomObjectOne);
    await saveTestRoom(roomObjectTwo);
    await saveTestRoom(roomObjectThree);

    const rooms = await persistentRoomsStore.getRooms(2, 1, false);

    expect(rooms).toBeDefined();
    expect(Object.values(rooms).length).toBe(2);
  });

  test('should return only Rooms with active users (non-disconnected)', async () => {
    const roomObjectDisconnectedUser = {
      id: uuid(),
      users: [
        {
          disconnected: true,
          id: uuid(),
          avatar: 5,
          username: 'Sergio'
        }
      ]
    };
    const roomObjectConnectedUser = {
      id: uuid(),
      users: [
        {
          disconnected: false,
          id: uuid(),
          avatar: 5,
          username: 'Sergio'
        }
      ]
    };
    const roomObjectConnectedUser2 = {
      id: uuid(),
      users: [
        {
          id: uuid(),
          avatar: 5,
          username: 'Sergio'
        }
      ]
    };
    const roomObjectNoUser = {
      id: uuid(),
      users: []
    };

    await saveTestRoom(roomObjectDisconnectedUser);
    await saveTestRoom(roomObjectConnectedUser);
    await saveTestRoom(roomObjectConnectedUser2);
    await saveTestRoom(roomObjectNoUser);

    const allRooms = await persistentRoomsStore.getRooms(5000, 0, false);
    expect(allRooms).toBeDefined();
    expect(Object.values(allRooms).length).toBe(4);

    const activeRooms = await persistentRoomsStore.getRooms(5000, 0, true);
    expect(activeRooms).toBeDefined();
    expect(Object.values(activeRooms).length).toBe(2);
  });
});

describe('housekeeping', () => {
  beforeAll(async () => {
    await persistentRoomsStore.init(
      LOCAL_MONGODB_CONNECTION_URI + '/' + LOCAL_MONGODB_TEST_DB_NAME
    );
  });

  afterAll(async () => {
    await persistentRoomsStore.close();
  });

  test('should mark for deletion and then delete rooms that have not been used for a long time', async () => {
    const oldRoomObject: TestRoom = {
      id: uuid(),
      users: {},
      description: 'test room old created and last activity timestamps',
      created: 0,
      lastActivity: 0
    };
    const newerRoomObject: TestRoom = {
      id: uuid(),
      users: {},
      description: 'test room  new',
      created: Date.now(),
      lastActivity: Date.now()
    };
    await saveTestRoom(oldRoomObject);
    await saveTestRoom(newerRoomObject);

    let houseKeepingReport = await persistentRoomsStore.housekeeping();
    expect(houseKeepingReport.markedForDeletion.length).toBe(1);
    expect(houseKeepingReport.markedForDeletion[0]).toEqual(oldRoomObject.id);
    expect(houseKeepingReport.deleted.length).toBe(0);

    // we can still fetch it, is marked for deletion
    let retrievedRoom = await getTestRoom(oldRoomObject.id);
    expect(retrievedRoom).toBeDefined();
    expect(retrievedRoom?.markedForDeletion).toBe(true);

    // --  call housekeeping a second time
    houseKeepingReport = await persistentRoomsStore.housekeeping();
    expect(houseKeepingReport.markedForDeletion.length).toBe(0);
    expect(houseKeepingReport.deleted.length).toBe(1);
    expect(houseKeepingReport.deleted[0]).toEqual(oldRoomObject.id);

    // now it no longer exists
    retrievedRoom = await getTestRoom(oldRoomObject.id);
    expect(retrievedRoom).toBeUndefined();

    // just make sure to remove the other room as well to clean up after ourselves.
    newerRoomObject.markedForDeletion = true;
    await saveTestRoom(newerRoomObject);
    await persistentRoomsStore.housekeeping();

    retrievedRoom = await getTestRoom(newerRoomObject.id);
    expect(retrievedRoom).toBeUndefined();
  });

  test('should mark rooms with lastActivity *just greater than threshold* for deletion ', async () => {
    // as of january 2022, the threshold is new 61 days
    const tStampThirtyOneDaysAgo = Date.now() - 61 * 24 * 60 * 60 * 1000 - 100; /* 100 ms margin */

    const oldRoomObject: TestRoom = {
      id: uuid(),
      users: {},
      description: 'test room, ancient',
      created: 0,
      lastActivity: tStampThirtyOneDaysAgo
    };

    await saveTestRoom(oldRoomObject);

    const houseKeepingReport = await persistentRoomsStore.housekeeping();
    expect(houseKeepingReport.markedForDeletion.length).toBe(1);
    expect(houseKeepingReport.markedForDeletion[0]).toEqual(oldRoomObject.id);
    expect(houseKeepingReport.deleted.length).toBe(0);

    // we can still fetch it, is marked for deletion
    let retrievedRoom = await getTestRoom(oldRoomObject.id);
    expect(retrievedRoom).toBeDefined();
    expect(retrievedRoom?.markedForDeletion).toBe(true);

    // on the second housekeeping, room is removed
    await persistentRoomsStore.housekeeping();
    retrievedRoom = await getTestRoom(oldRoomObject.id);
    expect(retrievedRoom).toBeUndefined();
  });

  test('should keep old rooms with recent activity', async () => {
    const oldRoomObject: TestRoom = {
      id: uuid(),
      users: {},
      description: 'test room old created but recent activity',
      created: 0,
      lastActivity: Date.now()
    };

    await saveTestRoom(oldRoomObject);

    // call housekeeping twice
    await persistentRoomsStore.housekeeping();
    const houseKeepingReport = await persistentRoomsStore.housekeeping();
    expect(houseKeepingReport.markedForDeletion.length).toBe(0);
    expect(houseKeepingReport.deleted.length).toBe(0);

    let retrievedRoom = await getTestRoom(oldRoomObject.id);
    expect(retrievedRoom).toBeDefined();
    expect(retrievedRoom?.markedForDeletion).toBeUndefined(); // flag never set

    // just make sure to remove the added room to clean up after ourselves.
    oldRoomObject.markedForDeletion = true;
    await saveTestRoom(oldRoomObject);
    await persistentRoomsStore.housekeeping();

    retrievedRoom = await getTestRoom(oldRoomObject.id);
    expect(retrievedRoom).toBeUndefined();
  });
});

test('has getStoreType() function', async () => {
  const storeTypeString = persistentRoomsStore.getStoreType();
  expect(storeTypeString).toBe('PersistentRoomsStore on mongodb');
});
