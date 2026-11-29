import type {Db} from 'mongodb';

import {toBulkOps} from '../migrate-util.js';
import type {LegacyRoom, RoomBulkOperations} from '../migrate-util.js';

const USERNAME_MIN_LENGTH = 3;
const USERNAME_MAX_LENGTH = 80;

/**
 * fixes username length criteria
 */
export async function up(db: Db) {
  const ops: RoomBulkOperations = [];

  await db
    .collection<LegacyRoom>('rooms')
    .find({})
    .forEach((room) => {
      if (room.users && Array.isArray(room.users)) {
        let atLeastOneUserModified = false;
        room.users = room.users.map((usr) => {
          if (!usr.username) {
            return usr;
          }

          const usrNameLength = usr.username.length;

          if (usrNameLength < USERNAME_MIN_LENGTH) {
            atLeastOneUserModified = true;
            usr.username = '_'.repeat(USERNAME_MIN_LENGTH - usrNameLength) + usr.username;
          } else if (usrNameLength > USERNAME_MAX_LENGTH) {
            atLeastOneUserModified = true;
            usr.username = usr.username.substr(0, USERNAME_MAX_LENGTH);
          }

          return usr;
        });

        if (atLeastOneUserModified) {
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
