import usersReducer from './users/usersReducer';
import storiesReducer from './stories/storiesReducer';
import estimationsReducer from './estimations/estimationsReducer';
import actionLogReducer from './actionLog/actionLogReducer';
import commandTrackingReducer from './commandTracking/commandTrackingReducer';
import roomReducer from './room/roomReducer';
import {getOwnUserId} from './users/usersSelectors';
import uiReducer from './ui/uiReducer';
import joiningReducer from './joining/joiningReducer';
import initialState from './initialState';
import type {AppAction, AppState} from './types';

/**
 * The portions of the state that are reduced by "normal" reducers (all but "actionLog")
 */
type SlicesState = Omit<AppState, 'actionLog'>;

/**
 * A reducer for one portion of the state. Receives the own userId (from the current state) as third argument.
 */
type SliceReducer<S> = (state: S | undefined, action: AppAction, ownUserId?: string) => S;

type SliceReducers = {[K in keyof SlicesState]: SliceReducer<SlicesState[K]>};

const combinedNewReducers = combineReducers({
  users: usersReducer,
  stories: storiesReducer,
  estimations: estimationsReducer,
  commandTracking: commandTrackingReducer,
  room: roomReducer,
  ui: uiReducer,
  joining: joiningReducer
});

export default function rootReducer(state: AppState = initialState(), action: AppAction): AppState {
  const modifiedState = combinedNewReducers(state, action);

  return actionLogReducer({...state, ...modifiedState}, action, state);
}

/**
 * quite similar like the original "combineReducers" from redux.
 * (Without the dev/test env warnings)
 *
 * Main difference:  we pass the own userId from the current state as third argument to each reducer!
 * This allows every reducer to check whether a userId from an event matches our own.
 * Alternatively, we could have reduced own userId to every portion of the state, which is cumbersome.
 *
 */
function combineReducers(reducers: SliceReducers) {
  const reducerKeys = Object.keys(reducers) as (keyof SlicesState)[]; // Object.keys() is typed as string[]

  return function combination(state: AppState, action: AppAction): SlicesState {
    const ownUserId = getOwnUserId(state);
    let hasChanged = false;
    const nextState: Partial<SlicesState> = {};

    const reduceSlice = <K extends keyof SlicesState>(key: K) => {
      const reducer: SliceReducer<SlicesState[K]> = reducers[key];
      const previousStateForKey = state[key];
      const nextStateForKey = reducer(previousStateForKey, action, ownUserId);
      if (typeof nextStateForKey === 'undefined') {
        throw new Error(`Reducer "${key}" returned undefined`);
      }
      nextState[key] = nextStateForKey;
      hasChanged = hasChanged || nextStateForKey !== previousStateForKey;
    };
    reducerKeys.forEach((key) => reduceSlice(key));

    hasChanged = hasChanged || reducerKeys.length !== Object.keys(state).length;
    // all reducers did run, thus "nextState" is complete
    return hasChanged ? (nextState as SlicesState) : state;
  };
}
