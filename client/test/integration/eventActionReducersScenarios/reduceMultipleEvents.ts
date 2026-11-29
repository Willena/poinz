import {applyMiddleware, createStore} from 'redux';
import thunkMiddleware from 'redux-thunk';
import type {AnyPoinzEvent} from '@poinz/shared';

import rootReducer from '../../../src/state/rootReducer';
import {eventReceived} from '../../../src/state/actions/eventActions';
import type {AppAction, AppState, SendCommand} from '../../../src/state/types';

const unexpectedSendCommand: SendCommand = (command) => {
  throw new Error(`Reducing events must not send commands. Tried to send "${command.name}"`);
};

/**
 * reduce a series of given events ("at once" , in sequence)
 *
 * @param startingState
 * @param events
 * @return The modified state
 */
export default function reduceMultipleEvents(
  startingState: AppState,
  events: AnyPoinzEvent[]
): AppState {
  const store = createStore(
    rootReducer,
    startingState,
    applyMiddleware(
      thunkMiddleware.withExtraArgument<SendCommand, AppState, AppAction>(unexpectedSendCommand)
    )
  );

  events.forEach((e) => {
    // Uncomment the following line for debugging integration tests
    // console.log(`[INTEGRATION_TEST] reducing event ${e.name}`);
    store.dispatch(eventReceived(e));
  });
  return store.getState();
}
