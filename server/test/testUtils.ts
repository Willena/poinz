import type {EventName, PoinzEvent, Room} from '@poinz/shared';

import uuid from '../src/uuid.js';

// we want to test with our real command- and event handlers.
import commandHandlers, {baseCommandSchema} from '../src/commandHandlers/commandHandlers.js';
import eventHandlers from '../src/eventHandlers/eventHandlers.js';
import commandProcessorFactory from '../src/commandProcessor.js';
import {roomSchemaValidatorFactory} from '../src/validation/schemaValidators.js';
import type {ProcessCommand, ProducedEvent, RoomsStore} from '../src/types.js';

const validateRoom = roomSchemaValidatorFactory();

/**
 * jest string matcher that will match our uuids (= unique identifiers) in use.  These are either the "old" uuidv4 or the "new" nanoid
 * (typed as unknown, so that it can be used at any place within an expected object)
 */
export const EXPECT_UUID_MATCHING: unknown = expect.stringMatching(
  new RegExp(
    /^([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}|[-a-z0-9_]{21})$/
  )
);

export function textToCsvDataUrl(csvContent: string): string {
  const base64data = Buffer.from(csvContent).toString('base64');
  return 'data:text/csv;base64,' + base64data;
}

export function textToJsonDataUrl(jsonContent: string): string {
  const base64data = Buffer.from(jsonContent).toString('base64');
  return 'data:application/json;base64,' + base64data;
}

/**
 * The mock rooms store implements the {@link RoomsStore} contract, and offers an additional "manipulate" function for tests
 */
export interface MockRoomsStore extends RoomsStore {
  /**
   * Manipulate the stored room object "outside" of the store. The given function receives the stored room and must return the (modified) room.
   */
  manipulate(fn: (room: Room) => Room): void;
}

/**
 * our mock roomsStore contains only one room.
 * commandProcessor will load this room (if set), and store back manipulated room.
 *
 * room object can be manually manipulated to prepare for different scenarios.
 *
 * @param initialRoom If not set, room will not exists in store.
 */
export function newMockRoomsStore(initialRoom?: Room): MockRoomsStore {
  let room: Room | undefined;

  if (initialRoom) {
    validateRoom(initialRoom); // just make sure that all of our tests work with valid room objects!
    room = detatchObject(initialRoom);
  }

  return {
    init: () => Promise.resolve(),
    close: () => Promise.resolve(),
    getRoomById: (id) => {
      if (!id) {
        throw new Error('Cannot get Room from mockStore if no roomId is provided!');
      }
      if (!room || room.id !== id) {
        return Promise.resolve(undefined);
      }
      return Promise.resolve(detatchObject(room));
    },
    saveRoom: (rm) => {
      validateRoom(rm);
      room = detatchObject(rm);
      return Promise.resolve();
    },
    getRooms: () => {
      if (!room) {
        return Promise.resolve({});
      }

      return Promise.resolve({
        [room.id]: detatchObject(room)
      });
    },
    getTotalRoomCount: () => Promise.resolve(room ? 1 : 0),
    housekeeping: () => Promise.resolve({markedForDeletion: [], deleted: []}),
    manipulate: (fn) => {
      if (!room) {
        throw new Error('Cannot "manipulate" the room: there is no room in the mockStore!');
      }
      const modifiedRoom = fn(room);
      if (!modifiedRoom) {
        throw new Error('Your function in "manipulate" must return the room!');
      }
      validateRoom(modifiedRoom);
      room = modifiedRoom;
    },
    getStoreType: () => 'MockRoomsStore for unit tests'
  };
}

const detatchObject = <T>(obj: T): T => JSON.parse(JSON.stringify(obj));

/**
 * Finds the (first) event with the given name in the list of produced events. Throws if there is no such event.
 * The returned event is narrowed to the matching event type, so its payload is typed.
 */
export function findEvent<N extends Exclude<EventName, 'commandRejected'>>(
  events: ProducedEvent[],
  eventName: N
): PoinzEvent<N> {
  const event = events.find((e): e is PoinzEvent<N> => e.name === eventName);
  if (!event) {
    throw new Error(`Expected produced events to contain an event "${eventName}"`);
  }
  return event;
}

export function prepEmpty(): {mockRoomsStore: MockRoomsStore; processor: ProcessCommand} {
  const mockRoomsStore = newMockRoomsStore();
  const processor = commandProcessorFactory(
    commandHandlers,
    baseCommandSchema,
    eventHandlers,
    mockRoomsStore
  );
  return {mockRoomsStore, processor};
}

const removeSampleStoryFromRoom = (mockRoomsStore: MockRoomsStore): void =>
  mockRoomsStore.manipulate((rm) => {
    rm.stories = [];
    rm.selectedStory = undefined;
    return rm;
  });

/**
 * create mock room store with one user in one room
 */
export async function prepOneUserInOneRoom(username = 'firstUser'): Promise<{
  userId: string;
  roomId: string;
  processor: ProcessCommand;
  mockRoomsStore: MockRoomsStore;
}> {
  const {mockRoomsStore, processor} = prepEmpty();

  const roomId = uuid();
  const userId = uuid();
  await processor(
    {
      id: uuid(),
      roomId,
      name: 'joinRoom',
      payload: {
        username
      }
    },
    userId
  );

  removeSampleStoryFromRoom(mockRoomsStore);

  return {userId, roomId, processor, mockRoomsStore};
}

export async function prepOneUserInOneRoomWithOneStory(username = 'firstUser'): Promise<{
  userId: string;
  storyId: string;
  roomId: string;
  processor: ProcessCommand;
  mockRoomsStore: MockRoomsStore;
}> {
  const {userId, roomId, processor, mockRoomsStore} = await prepOneUserInOneRoom(username);

  const {producedEvents: adEvents} = await processor(
    {
      id: uuid(),
      roomId: roomId,
      name: 'addStory',
      payload: {
        title: 'the title',
        description: 'This will be awesome'
      }
    },
    userId
  );
  const storyId = findEvent(adEvents, 'storyAdded').payload.storyId;

  return {userId, storyId, roomId, processor, mockRoomsStore};
}

export interface TwoUsersWithStory {
  userIdOne: string;
  userIdTwo: string;
  roomId: string;
  storyId: string;
  processor: ProcessCommand;
  mockRoomsStore: MockRoomsStore;
}

export async function prepTwoUsersInOneRoomWithOneStoryAndEstimate(
  username?: string,
  storyTitle?: string,
  estimationValue = 8
): Promise<TwoUsersWithStory> {
  const {userIdOne, userIdTwo, roomId, storyId, processor, mockRoomsStore} =
    await prepTwoUsersInOneRoomWithOneStory(username, storyTitle);

  await processor(
    {
      id: uuid(),
      roomId: roomId,
      name: 'giveStoryEstimate',
      payload: {
        storyId: storyId,
        value: estimationValue
      }
    },
    userIdOne
  );

  return {userIdOne, userIdTwo, roomId, storyId, processor, mockRoomsStore};
}

/**
 * create mock room store with two users in one room, a story already added (via cmd)
 */
export async function prepTwoUsersInOneRoomWithOneStory(
  username = 'firstUser',
  storyTitle = 'new super story'
): Promise<TwoUsersWithStory> {
  const {mockRoomsStore, processor} = prepEmpty();

  const roomId = uuid();
  const userIdOne = uuid();
  const userIdTwo = uuid();
  await processor(
    {
      id: uuid(),
      roomId,
      name: 'joinRoom',
      payload: {
        username
      }
    },
    userIdOne
  );

  removeSampleStoryFromRoom(mockRoomsStore);

  await processor(
    {
      id: uuid(),
      roomId,
      name: 'joinRoom',
      payload: {
        username: 'secondUser'
      }
    },
    userIdTwo
  );

  const {producedEvents: addEvents} = await processor(
    {
      id: uuid(),
      roomId,
      name: 'addStory',
      payload: {
        title: storyTitle,
        description: 'This will be awesome'
      }
    },
    userIdOne
  );
  const storyId = findEvent(addEvents, 'storyAdded').payload.storyId;

  return {userIdOne, userIdTwo, roomId, storyId, processor, mockRoomsStore};
}
