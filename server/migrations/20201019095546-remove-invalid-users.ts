import type {Db} from 'mongodb';

import {toBulkOps} from '../migrate-util.js';
import type {LegacyRoom, RoomBulkOperations} from '../migrate-util.js';

/**
 * removes users that have no "id" field
 */
export async function up(db: Db) {
  const ops: RoomBulkOperations = [];

  await db
    .collection<LegacyRoom>('rooms')
    .find({})
    .forEach((room) => {
      if (room.users && Array.isArray(room.users)) {
        const lengthBeforeFiltering = room.users.length;
        room.users = room.users.filter((usr) => usr.id);
        if (room.users.length !== lengthBeforeFiltering) {
          toBulkOps(ops, room);
        }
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
