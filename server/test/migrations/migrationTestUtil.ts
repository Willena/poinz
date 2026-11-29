import type {BulkWriteResult, WithId} from 'mongodb';

import type {LegacyStory, LegacyUser} from '../../migrate-util.js';
import type {NewLegacyRoom, RoomsCollection} from './db.js';

/**
 * @param bWriteResult The result of "up" or "down" of a migration. Undefined, if the migration did not modify anything.
 */
export function throwIfBulkWriteResultInvalid(
  bWriteResult: BulkWriteResult | undefined,
  expectedModCount = 1
): void {
  if (!bWriteResult || bWriteResult.modifiedCount !== expectedModCount) {
    throw new Error(
      'Make sure, you run these tests with the jest option "--runInBand". (prevents tests running in parallel)! ModificationCount is ' +
        bWriteResult?.modifiedCount
    );
  }
}

export async function findRoomById(
  roomz: RoomsCollection,
  roomId: string
): Promise<WithId<NewLegacyRoom>> {
  const room = await roomz.findOne({id: roomId});
  if (!room) {
    throw new Error('Room ' + roomId + ' not found in db!');
  }
  return room;
}

/**
 * "users" and "stories" are either arrays (current structure) or objects indexed by id (legacy structure).
 * These helpers narrow the type of the persisted property (and fail if it is not of the expected structure).
 */
export function usersAsArray(room: NewLegacyRoom): LegacyUser[] {
  if (!Array.isArray(room.users)) {
    throw new Error('Expected "users" to be an array');
  }
  return room.users;
}

export function usersAsObject(room: NewLegacyRoom): Record<string, LegacyUser> {
  if (!room.users || Array.isArray(room.users)) {
    throw new Error('Expected "users" to be an object');
  }
  return room.users;
}

export function storiesAsArray(room: NewLegacyRoom): LegacyStory[] {
  if (!Array.isArray(room.stories)) {
    throw new Error('Expected "stories" to be an array');
  }
  return room.stories;
}

export function storiesAsObject(room: NewLegacyRoom): Record<string, LegacyStory> {
  if (!room.stories || Array.isArray(room.stories)) {
    throw new Error('Expected "stories" to be an object');
  }
  return room.stories;
}
