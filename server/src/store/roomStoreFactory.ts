import persistentRoomsStore from './persistentRoomsStore.js';
import inMemoryRoomsStore from './inMemoryRoomsStore.js';
import getLogger from '../getLogger.js';
import type {HousekeepingResult, RoomsStore} from '../types.js';

const LOGGER = getLogger('roomStoreFactory');

/**
 * will return either a persistent or in-memory rooms store
 * @param persistent  Either falsy, then inMemory storage is used, or a db connection URI
 * @returns the initialized rooms store
 */
export default async function getNewRoomsStore(persistent: boolean | string): Promise<RoomsStore> {
  const store = persistent ? persistentRoomsStore : inMemoryRoomsStore;
  await store.init(typeof persistent === 'string' ? persistent : undefined);

  const houseKeepingResult = await store.housekeeping();
  logHouseKeepingResult(houseKeepingResult);

  return store;
}

function logHouseKeepingResult(result: HousekeepingResult): void {
  LOGGER.info(
    `houskeeping for roomStore done. Marked rooms for deletion ${JSON.stringify(
      result.markedForDeletion
    )} (${result.markedForDeletion.length}). Deleted rooms ${JSON.stringify(result.deleted)} (${
      result.deleted.length
    }).`
  );
}
