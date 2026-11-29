import {MongoClient} from 'mongodb';
import type {Collection, Db, ObjectId} from 'mongodb';
import type {Room} from '@poinz/shared';

import getLogger from '../getLogger.js';
import type {HousekeepingResult, RoomsStore} from '../types.js';

const COLLECTION_NAME = 'rooms';

// on every server start, we run DB "Housekeeping".
// if a room has a "lastActivity" timestamp that is older than X days, it is marked for deletion.
// in the next subsequent housekeeping run, these rooms are deleted!
// in January 2022 we raised it from 31 days (a month) to 61 days (two months)
const AUTOMATIC_ROOM_DELETION_THRESHOLD_DAYS = 61;

const LOGGER = getLogger('persistentRoomsStore');

let clientInstance: MongoClient;
let dbInstance: Db;
let roomsCollection: Collection<Room>;

/** Only the ids of a room document: the mongodb internal id and the room id */
interface RoomIds {
  _id: ObjectId;
  id: string;
}

/**
 * implementation of a persistent room storage using mongoDB
 *
 *
 * see https://www.npmjs.com/package/mongodb
 *
 * v3.5  http://mongodb.github.io/node-mongodb-native/3.5/    and    http://mongodb.github.io/node-mongodb-native/3.5/api/
 *
 */
const persistentRoomsStore: RoomsStore = {
  init,
  close,
  saveRoom,
  getRoomById,
  getRooms,
  getTotalRoomCount,
  housekeeping,
  getStoreType
};

export default persistentRoomsStore;

/**
 * initialize the persistent room storage
 * @param connectionURI The db uri already contains username and password
 */
async function init(connectionURI?: string): Promise<void> {
  if (!connectionURI || typeof connectionURI !== 'string') {
    throw new Error('Please provide "connectionURI" as string');
  }

  LOGGER.info('Using persistent storage');

  clientInstance = new MongoClient(connectionURI, {
    serverSelectionTimeoutMS: 4000
  });

  try {
    clientInstance = await clientInstance.connect();
    dbInstance = clientInstance.db(); // connection string contains db name
    await dbInstance.command({ping: 1});

    logDbConnection(clientInstance);

    roomsCollection = dbInstance.collection<Room>(COLLECTION_NAME);

    await roomsCollection.createIndex('id', {unique: true, name: 'id_roomId'});
  } catch {
    throw new Error('Could not connect to persistent Storage ' + connectionURI);
  }
}

async function close(): Promise<void> {
  if (clientInstance) {
    await clientInstance.close();
  }
}

/**
 * Safely extract information about connection, do not log "url" (connectionURI), it might contain auth info.
 *
 * @param clInstance
 */
function logDbConnection(clInstance: MongoClient): void {
  const {options} = clInstance;

  const server =
    options && options.hosts && options.hosts.length
      ? `${options.hosts[0].host}:${options.hosts[0].port}`
      : '?';
  const dbName = options ? options.dbName : '?';

  LOGGER.info(`connected to mongodb on "${server}", dbName "${dbName}"`);
}

/**
 * remove old/unused rooms
 * remove rooms that are marked for deletion.
 * mark rooms for deletion that have a "lastActivity" timestamp below threshold
 *
 */
async function housekeeping(): Promise<HousekeepingResult> {
  const deletedIds = await houskeepingDeleteMarked();

  const markedIds = await housekeepingMarkForDeletion();

  return {
    markedForDeletion: markedIds,
    deleted: deletedIds
  };
}

async function houskeepingDeleteMarked(): Promise<string[]> {
  const rooms = await roomsCollection
    .find({markedForDeletion: true})
    .project<RoomIds>({_id: 1, id: 1})
    .toArray();
  const roomIds = rooms.map((r) => r.id);
  const roomInternalIds = rooms.map((r) => r._id);

  const deleteResult = await roomsCollection.deleteMany({_id: {$in: roomInternalIds}});

  if (rooms.length !== deleteResult.deletedCount) {
    LOGGER.warn('inconsistency during houskeepingDeleteMarked', rooms, deleteResult.deletedCount);
  }

  return roomIds;
}

async function housekeepingMarkForDeletion(): Promise<string[]> {
  const moreThanXDaysInMS = 1000 * 60 * 60 * 24 * AUTOMATIC_ROOM_DELETION_THRESHOLD_DAYS; // 1000 ms * 60 seconds * 60 minutes * 24 h * DAYS
  const thresholdTimeStamp = Date.now() - moreThanXDaysInMS;

  const rooms = await roomsCollection
    .find({lastActivity: {$lt: thresholdTimeStamp}})
    .project<RoomIds>({_id: 1, id: 1})
    .toArray();
  const roomIds = rooms.map((r) => r.id);
  const roomInternalIds = rooms.map((r) => r._id);

  const updateResult = await roomsCollection.updateMany(
    {
      _id: {$in: roomInternalIds}, // where _id is within list of found rooms
      markedForDeletion: {$ne: true} // AND not marked (flag not present or set to falsy value)
    },
    {$set: {markedForDeletion: true}}
  );

  if (roomIds.length !== updateResult.matchedCount) {
    LOGGER.error(
      'inconsistency during housekeepingMarkForDeletion',
      roomIds,
      updateResult.matchedCount
    );
  }

  return roomIds;
}

/**
 * saves the given room object (replaces an already existing room with the same unique "id")
 *
 * @param room
 */
async function saveRoom(room: Room): Promise<void> {
  await roomsCollection.replaceOne({id: room.id}, room, {upsert: true});
}

/**
 * returns a room by its unique id (the roomId, not the mongodb internal _id)
 * @param roomId
 */
async function getRoomById(roomId: string): Promise<Room | undefined> {
  if (!roomId) {
    throw new Error('Cannot get Room from persistentStore if no roomId is provided!');
  }

  const room = await roomsCollection.findOne({id: roomId});

  if (room) {
    Reflect.deleteProperty(room, '_id'); // we don't want to return the room with the mongodb internal id
    return room;
  } else {
    return undefined;
  }
}

/**
 *
 * @param limit
 * @param offset
 * @param onlyActive
 * @return Returns a plain JS object, indexed by the roomIds (id->Room)
 */
async function getRooms(
  limit: number,
  offset: number,
  onlyActive = false
): Promise<Record<string, Room>> {
  const rooms = await roomsCollection
    .find(onlyActive ? {users: {$elemMatch: {disconnected: {$ne: true}}}} : {})
    .sort({
      lastActivity: -1,
      id: 1
    })
    .skip(offset)
    .limit(limit)
    .toArray();

  return rooms.reduce<Record<string, Room>>((roomsMap, currentRoom) => {
    Reflect.deleteProperty(currentRoom, '_id');
    roomsMap[currentRoom.id] = currentRoom;
    return roomsMap;
  }, {});
}

async function getTotalRoomCount(onlyActive = false): Promise<number> {
  return await roomsCollection.countDocuments(
    onlyActive ? {users: {$elemMatch: {disconnected: {$ne: true}}}} : {}
  );
}

function getStoreType(): string {
  return 'PersistentRoomsStore on mongodb';
}
