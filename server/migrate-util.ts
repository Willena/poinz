import type {AnyBulkWriteOperation, ObjectId, WithId} from 'mongodb';

/**
 * A user as it is found in the documents of the "rooms" collection while migrating. Loosely typed: the structure of the
 * stored documents depends on the point in time the migrations were written (e.g. old rooms may contain users without "id").
 */
export interface LegacyUser {
  id?: string;
  username?: string;
  avatar?: number | null;
  [key: string]: unknown;
}

/**
 * A story as it is found in the documents of the "rooms" collection while migrating. (see {@link LegacyUser})
 */
export interface LegacyStory {
  id?: string;
  title: string;
  [key: string]: unknown;
}

/**
 * A room document as it is found in the "rooms" collection while migrating. (see {@link LegacyUser})
 * Very old rooms contain "users" and "stories" as objects (indexed by id), newer ones as arrays.
 */
export interface LegacyRoom {
  _id: ObjectId;
  users?: LegacyUser[] | Record<string, LegacyUser>;
  stories?: LegacyStory[] | Record<string, LegacyStory>;
  autoReveal?: boolean;
  [key: string]: unknown;
}

export type RoomBulkOperations = AnyBulkWriteOperation<LegacyRoom>[];

/**
 * @param arr An array of objects that all have an "id"
 */
export const indexById = <T extends {id?: string}>(arr: T[]): Record<string, T> =>
  Array.isArray(arr)
    ? arr.reduce<Record<string, T>>((total, currItem) => {
        if (!currItem.id) {
          throw new Error('cannot index by id!');
        }
        total[currItem.id] = currItem;
        return total;
      }, {})
    : {};

export const toBulkOps = (opsArray: RoomBulkOperations, room: WithId<LegacyRoom>): void => {
  opsArray.push({
    replaceOne: {
      filter: {_id: room._id},
      replacement: room,
      upsert: false
    }
  });
};
