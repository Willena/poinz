import type {Db} from 'mongodb';

import {toBulkOps} from '../migrate-util.js';
import type {LegacyRoom, RoomBulkOperations} from '../migrate-util.js';

/**
 * truncates story titles that are longer than 100 chars
 */
export async function up(db: Db) {
  const ops: RoomBulkOperations = [];

  await db
    .collection<LegacyRoom>('rooms')
    .find({})
    .forEach((room) => {
      if (room.stories && Array.isArray(room.stories)) {
        let atLeastOneStoryModified = false;
        room.stories = room.stories.map((stry) => {
          if (stry.title.length > 1000) {
            atLeastOneStoryModified = true;
            stry.title = stry.title.substr(0, 1000);
          }
          return stry;
        });

        if (atLeastOneStoryModified) {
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
