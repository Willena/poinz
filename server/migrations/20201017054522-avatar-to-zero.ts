import type {Db} from 'mongodb';

import {toBulkOps} from '../migrate-util.js';
import type {LegacyRoom, RoomBulkOperations} from '../migrate-util.js';

/**
 * sets "avatar" on user to 0
 */
export async function up(db: Db) {
  const ops: RoomBulkOperations = [];

  await db
    .collection<LegacyRoom>('rooms')
    .find({})
    .forEach((room) => {
      if (room.users && Array.isArray(room.users)) {
        room.users = room.users.map((user) => {
          if (!user.avatar) {
            user.avatar = 0;
          }
          return user;
        });
        toBulkOps(ops, room);
      }
    });

  if (ops.length) {
    return db.collection<LegacyRoom>('rooms').bulkWrite(ops);
  }
}

/**
 * cannot undo
 */
export async function down() {}
