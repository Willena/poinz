import configureStore from '../../src/state/configureStore';
import initialState from '../../src/state/initialState';
import {usersInitialState} from '../../src/state/users/usersReducer';

test('should return a correctly configured store with initial state', () => {
  const preloadedState = {
    ...initialState(),
    users: {...usersInitialState, ownUserId: 'some'},
    other: 'data'
  };
  const store = configureStore(preloadedState);
  expect(store).toBeDefined();
  expect(store.dispatch).toBeDefined();
  expect(store.getState()).toHaveProperty('other', 'data');
});
