import type {Db} from 'mongodb';

import {toBulkOps} from '../migrate-util.js';
import type {LegacyRoom, RoomBulkOperations} from '../migrate-util.js';

/**
 * sets autoReveal "true" on all rooms that do not have the property set to either true or false.
 */
export async function up(db: Db) {
  const ops: RoomBulkOperations = [];

  await db
    .collection<LegacyRoom>('rooms')
    .find({})
    .forEach((room) => {
      if (room.autoReveal !== true && room.autoReveal !== false) {
        room.autoReveal = true;
        toBulkOps(ops, room);
      }
    });

  if (ops.length) {
    return db.collection<LegacyRoom>('rooms').bulkWrite(ops);
  }
}

/**
 * removes autoReveal flag on every room
 */
export async function down(db: Db) {
  const ops: RoomBulkOperations = [];

  await db
    .collection<LegacyRoom>('rooms')
    .find({})
    .forEach((room) => {
      delete room.autoReveal;
      toBulkOps(ops, room);
    });

  if (ops.length) {
    return db.collection<LegacyRoom>('rooms').bulkWrite(ops);
  }
}
