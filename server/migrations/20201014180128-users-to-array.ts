import type {Db} from 'mongodb';

import {indexById, toBulkOps} from '../migrate-util.js';
import type {LegacyRoom, RoomBulkOperations} from '../migrate-util.js';

/**
 * Migrates object "users" (key is userId) to array of users
 */
export async function up(db: Db) {
  const ops: RoomBulkOperations = [];

  await db
    .collection<LegacyRoom>('rooms')
    .find({})
    .forEach((room) => {
      if (room.users && !Array.isArray(room.users)) {
        room.users = Object.values(room.users);
        toBulkOps(ops, room);
      }
    });

  if (ops.length) {
    return db.collection<LegacyRoom>('rooms').bulkWrite(ops);
  }
}

/**
 * Migrates array "users" back to object (key is userId)
 */
export async function down(db: Db) {
  const ops: RoomBulkOperations = [];

  await db
    .collection<LegacyRoom>('rooms')
    .find({})
    .forEach((room) => {
      if (room.users && Array.isArray(room.users)) {
        room.users = indexById(room.users);
        toBulkOps(ops, room);
      }
    });

  if (ops.length) {
    return db.collection<LegacyRoom>('rooms').bulkWrite(ops);
  }
}
