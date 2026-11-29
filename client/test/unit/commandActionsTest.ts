import {applyMiddleware, createStore} from 'redux';
import thunkMiddleware from 'redux-thunk';

import {joinIfReady} from '../../src/state/actions/commandActions';
import initialState from '../../src/state/initialState';
import rootReducer from '../../src/state/rootReducer';
import type {AppAction, AppState, OutgoingCommand, SendCommand} from '../../src/state/types';

/**
 * Creates a redux store with the given state. "dispatch" is spied on, so that we can pass it to our thunk and check the calls.
 */
function createMocks(startingState: AppState) {
  const mockSendCommand = jest.fn<void, [OutgoingCommand]>();
  const store = createStore(
    rootReducer,
    startingState,
    applyMiddleware(
      thunkMiddleware.withExtraArgument<SendCommand, AppState, AppAction>(mockSendCommand)
    )
  );
  const mockDispatch = jest.spyOn(store, 'dispatch');

  return {store, mockDispatch, mockSendCommand};
}

test('joinIfReady: no presets in state: first username then roomId', () => {
  const {store, mockDispatch, mockSendCommand} = createMocks(initialState());

  joinIfReady({username: 'Jimmy'})(store.dispatch, store.getState, mockSendCommand);
  expect(mockDispatch.mock.calls.length).toBe(1);
  expect(mockSendCommand.mock.calls.length).toBe(0);

  joinIfReady({roomId: 'super-room'})(store.dispatch, store.getState, mockSendCommand);
  expect(mockDispatch.mock.calls.length).toBe(2);
  expect(mockSendCommand.mock.calls.length).toBe(1);
  expect(mockSendCommand.mock.calls[0][0]).toEqual({
    name: 'joinRoom',
    payload: {
      username: 'Jimmy'
    },
    roomId: 'super-room'
  });
});

test('joinIfReady: no presets in state: first roomId then username', () => {
  const {store, mockDispatch, mockSendCommand} = createMocks(initialState());

  joinIfReady({roomId: 'super-room'})(store.dispatch, store.getState, mockSendCommand);
  expect(mockDispatch.mock.calls.length).toBe(1);
  expect(mockSendCommand.mock.calls.length).toBe(0);

  joinIfReady({username: 'Jimmy'})(store.dispatch, store.getState, mockSendCommand);
  expect(mockDispatch.mock.calls.length).toBe(2);
  expect(mockSendCommand.mock.calls.length).toBe(1);
  expect(mockSendCommand.mock.calls[0][0]).toEqual({
    name: 'joinRoom',
    payload: {
      username: 'Jimmy'
    },
    roomId: 'super-room'
  });
});

test('joinIfReady: username & userId preset in state:  ', () => {
  const state = initialState();

  // let's set a username in state (would be from localstorage)
  state.joining.userdata.username = 'Johnny';
  state.joining.userdata.userId = 'user-id-johnny';

  const {store, mockDispatch, mockSendCommand} = createMocks(state);

  joinIfReady({roomId: 'super-room'})(store.dispatch, store.getState, mockSendCommand);
  expect(mockDispatch.mock.calls.length).toBe(1);
  expect(mockSendCommand.mock.calls.length).toBe(1);
  expect(mockSendCommand.mock.calls[0][0]).toEqual({
    name: 'joinRoom',
    payload: {
      username: 'Johnny'
    },
    roomId: 'super-room',
    userId: 'user-id-johnny'
  });
});
