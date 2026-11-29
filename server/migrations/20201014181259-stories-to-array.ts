import type {Db} from 'mongodb';

import {indexById, toBulkOps} from '../migrate-util.js';
import type {LegacyRoom, RoomBulkOperations} from '../migrate-util.js';

/**
 * Migrates object "stories" (key is storyId) to array of stories
 */
export async function up(db: Db) {
  const ops: RoomBulkOperations = [];

  await db
    .collection<LegacyRoom>('rooms')
    .find({})
    .forEach((room) => {
      if (room.stories && !Array.isArray(room.stories)) {
        room.stories = Object.values(room.stories);
        toBulkOps(ops, room);
      }
    });

  if (ops.length) {
    return db.collection<LegacyRoom>('rooms').bulkWrite(ops);
  }
}

/**
 * Migrates array "stories" back to object (key is storyId)
 */
export async function down(db: Db) {
  const ops: RoomBulkOperations = [];

  await db
    .collection<LegacyRoom>('rooms')
    .find({})
    .forEach((room) => {
      if (room.stories && Array.isArray(room.stories)) {
        room.stories = indexById(room.stories);
        toBulkOps(ops, room);
      }
    });

  if (ops.length) {
    return db.collection<LegacyRoom>('rooms').bulkWrite(ops);
  }
}
