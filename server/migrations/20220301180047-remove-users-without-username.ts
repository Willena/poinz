import type {Db} from 'mongodb';

import {toBulkOps} from '../migrate-util.js';
import type {LegacyRoom, RoomBulkOperations} from '../migrate-util.js';

/**
 * Removes all users from a room that have no username set.
 */
export async function up(db: Db) {
  const ops: RoomBulkOperations = [];

  await db
    .collection<LegacyRoom>('rooms')
    .find({})
    .forEach((room) => {
      if (!Array.isArray(room.users)) {
        throw new Error('Expected "room.users" to be defined and to be an array!');
      }

      if (room.users.findIndex((u) => !u.username) >= 0) {
        room.users = room.users.filter((u) => u.username);
        toBulkOps(ops, room);
      }
    });

  if (ops.length) {
    return db.collection<LegacyRoom>('rooms').bulkWrite(ops);
  }
}

/**
 * cannot go back
 */
export async function down() {}
