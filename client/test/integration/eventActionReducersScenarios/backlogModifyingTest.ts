import reduceMultipleEvents from './reduceMultipleEvents';
import loadEventsFromJson from './loadEventsFromJson';
import type {Scenario} from './loadEventsFromJson';
import {
  getSelectedStory,
  getSelectedStoryId,
  getStoriesById,
  getTrashedStories,
  isAStorySelected
} from '../../../src/state/stories/storiesSelectors';
import getScenarioStartingState from './getScenarioStartingState';
import type {AppState} from '../../../src/state/types';

let scenario: Scenario;

beforeAll(async () => {
  scenario = await loadEventsFromJson('backlogModifyingTest.json');
});

beforeEach(() => {
  scenario.reset();
});

test('Adding Stories', async () => {
  const joinedEvtOne = scenario.eventAt(1, 'joinedRoom');
  const addedEvtDefault = scenario.eventAt(4, 'storyAdded'); // on room creation, a default "sample" story is already added
  const addedEvtOne = scenario.eventAt(9, 'storyAdded');
  const addedEvtTwo = scenario.eventAt(10, 'storyAdded');

  const modifiedState = reduceMultipleEvents(
    getScenarioStartingState(joinedEvtOne.correlationId),
    scenario.getNextEvents(11) // we don't need all events, only the first 12 events until both stories are added
  );

  // stories are correctly stored as object. storyIds are the keys.
  // no "estimations" on stories. estimations are stored separately on state

  expect(getStoriesById(modifiedState)[addedEvtOne.payload.storyId]).toEqual({
    id: addedEvtOne.payload.storyId,
    title: addedEvtOne.payload.title,
    description: addedEvtOne.payload.description,
    createdAt: addedEvtOne.payload.createdAt
  });
  expect(getStoriesById(modifiedState)[addedEvtTwo.payload.storyId]).toEqual({
    id: addedEvtTwo.payload.storyId,
    title: addedEvtTwo.payload.title,
    description: addedEvtTwo.payload.description,
    createdAt: addedEvtTwo.payload.createdAt
  });

  expect(isAStorySelected(modifiedState)).toBe(true);
  expect(getSelectedStoryId(modifiedState)).toBe(addedEvtDefault.payload.storyId);
  expect(getSelectedStory(modifiedState)).toMatchObject({
    id: addedEvtDefault.payload.storyId,
    title: addedEvtDefault.payload.title
  });
});

test('Editing Stories', async () => {
  const joinedEvtOne = scenario.eventAt(1, 'joinedRoom');

  const addedEvtOne = scenario.eventAt(9, 'storyAdded');
  const addedEvtTwo = scenario.eventAt(10, 'storyAdded');

  const changedEvtOne = scenario.eventAt(11, 'storyChanged');
  const changedEvtTwo = scenario.eventAt(12, 'storyChanged');

  const modifiedState = reduceMultipleEvents(
    getScenarioStartingState(joinedEvtOne.correlationId),
    scenario.getNextEvents(13) // we don't need all events,  only the first 13 events until both stories are edited (changed)
  );

  expect(getStoriesById(modifiedState)[addedEvtOne.payload.storyId]).toEqual({
    id: addedEvtOne.payload.storyId,
    title: changedEvtOne.payload.title,
    description: changedEvtOne.payload.description,
    createdAt: addedEvtOne.payload.createdAt,
    editMode: false
  });

  expect(getStoriesById(modifiedState)[addedEvtTwo.payload.storyId]).toEqual({
    id: addedEvtTwo.payload.storyId,
    title: changedEvtTwo.payload.title,
    description: changedEvtTwo.payload.description,
    createdAt: addedEvtTwo.payload.createdAt,
    editMode: false
  });
});

test('Trashing, Restoring and Deleting stories', () => {
  let modifiedState;

  const joinedEvtOne = scenario.eventAt(1, 'joinedRoom');
  const addedEvtOne = scenario.eventAt(9, 'storyAdded');
  const addedEvtTwo = scenario.eventAt(10, 'storyAdded');

  modifiedState = reduceMultipleEvents(
    getScenarioStartingState(joinedEvtOne.correlationId),
    scenario.getNextEvents(14) // up until trashed
  );
  expect(getTrashedStories(modifiedState).length).toBe(1);
  expect(getTrashedStories(modifiedState)[0].id).toBe(addedEvtTwo.payload.storyId);
  expect(getStoriesById(modifiedState)[addedEvtTwo.payload.storyId].trashed).toBe(true);
  expect(getStoriesById(modifiedState)[addedEvtOne.payload.storyId].trashed).toBeUndefined(); // unchanged

  modifiedState = reduceMultipleEvents(modifiedState, scenario.getSingleNextEvent()); // restored event
  expect(getStoriesById(modifiedState)[addedEvtTwo.payload.storyId].trashed).toBe(false);
  expect(getStoriesById(modifiedState)[addedEvtOne.payload.storyId].trashed).toBeUndefined(); // unchanged

  modifiedState = reduceMultipleEvents(modifiedState, scenario.getNextEvents(2)); // trashed & deleted event
  expect(getStoriesById(modifiedState)[addedEvtOne.payload.storyId]).toBeUndefined(); // story is removed completely

  expect(getStoriesById(modifiedState)[addedEvtTwo.payload.storyId].trashed).toBe(false);
});

test('manual ordering', () => {
  let modifiedState;

  const joinedEvtOne = scenario.eventAt(1, 'joinedRoom');

  modifiedState = reduceMultipleEvents(
    getScenarioStartingState(joinedEvtOne.correlationId),
    scenario.getNextEvents(20) // up until and including first "sortOrderSet"
  );

  const sortOrderSetOne = scenario.eventAt(19, 'sortOrderSet');
  const sortOrderSetTwo = scenario.eventAt(20, 'sortOrderSet');

  const getCurrentStoriesAndOrder = (state: AppState) =>
    Object.values(getStoriesById(state))
      .sort((sA, sB) => Number(sA.sortOrder) - Number(sB.sortOrder))
      .map((s) => s.id);

  expect(getCurrentStoriesAndOrder(modifiedState)).toEqual(sortOrderSetOne.payload.sortOrder);

  modifiedState = reduceMultipleEvents(modifiedState, scenario.getSingleNextEvent());

  expect(getCurrentStoriesAndOrder(modifiedState)).toEqual(sortOrderSetTwo.payload.sortOrder);
});
