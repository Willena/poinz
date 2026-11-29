import type {Room} from '@poinz/shared';

import getLogger from '../getLogger.js';
import type {HousekeepingResult, RoomsStore} from '../types.js';

/**
 *  This is the non-persistent (in-memory) roomsStore implementation.
 *  Switch between persistent / non-persistent store is done in settings.js
 */

let rooms: Record<string, Room> = {};

const LOGGER = getLogger('inMemoryRoomsStore');

const inMemoryRoomsStore: RoomsStore = {
  init,
  close,
  saveRoom,
  getRoomById,
  getRooms,
  getTotalRoomCount,
  housekeeping,
  getStoreType
};

export default inMemoryRoomsStore;

async function init(): Promise<void> {
  LOGGER.info('Using in-memory storage');
  rooms = {};
}

async function close(): Promise<void> {
  // nothing to do here
}

async function housekeeping(): Promise<HousekeepingResult> {
  // nothing to do here so far. currently we assume that since this is in memory, storage gets erased regularly on application restart.
  // since this currently happens at least once a day (since current deployment kills app if not used), no action needed here
  return {
    markedForDeletion: [],
    deleted: []
  };
}

async function getRoomById(roomId: string): Promise<Room | undefined> {
  if (!roomId) {
    throw new Error('Cannot get Room from inMemoryStore if no roomId is provided!');
  }

  const room = rooms[roomId];
  if (!room) {
    return undefined;
  }

  return detachObject(room);
}

async function saveRoom(room: Room): Promise<void> {
  rooms[room.id] = detachObject(room);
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
  const roomList = Object.values(rooms).slice(offset, offset + limit);

  return roomList.reduce<Record<string, Room>>((roomsMap, currentRoom) => {
    if (!onlyActive || currentRoom.users.some((u) => !u.disconnected)) {
      roomsMap[currentRoom.id] = currentRoom;
    }
    return roomsMap;
  }, {});
}

async function getTotalRoomCount(onlyActive = false): Promise<number> {
  const roomList = Object.values(rooms);
  if (onlyActive) {
    return roomList.filter((r) => r.users.some((u) => !u.disconnected)).length;
  } else {
    return roomList.length;
  }
}

function getStoreType(): string {
  return 'InMemoryRoomsStore';
}

/**
 * mimick the "detaching" ob objects when they are persisted in a store (e.g. a database)
 * imperfect: "undefined" properties will be lost, functions will be lost, JS "Date" instances are serialized
 * Thus, make sure that dates are stored as numbers (unix time)
 *
 * Works for our use!
 */
const detachObject = <T>(obj: T): T => JSON.parse(JSON.stringify(obj));
