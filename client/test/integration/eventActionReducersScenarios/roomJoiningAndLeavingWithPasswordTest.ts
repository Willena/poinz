import reduceMultipleEvents from './reduceMultipleEvents';
import loadEventsFromJson from './loadEventsFromJson';
import type {Scenario} from './loadEventsFromJson';
import getScenarioStartingState from './getScenarioStartingState';

let scenario: Scenario;

beforeAll(async () => {
  scenario = await loadEventsFromJson('roomJoiningAndLeavingWithPasswordTest.json');
});

beforeEach(() => {
  scenario.reset();
});

test('You create a room on the fly, then set password & you re-join with that password', () => {
  const secondJoinedEvent = scenario.eventAt(9, 'joinedRoom');
  const tokenIssuedEvent = scenario.eventAt(10, 'tokenIssued');

  const modifiedState = reduceMultipleEvents(
    getScenarioStartingState(secondJoinedEvent.correlationId),
    scenario.events
  );

  expect(modifiedState.room.roomId).toEqual(scenario.eventAt(0, 'roomCreated').roomId);
  expect(modifiedState.room.passwordProtected).toBe(true);
  expect(modifiedState.users.ownUserToken).toBe(tokenIssuedEvent.payload.token);
});
