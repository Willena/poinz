import {useDispatch, useSelector} from 'react-redux';
import type {TypedUseSelectorHook} from 'react-redux';

import type {AppDispatch, AppState} from './types';

export type {
  AppAction,
  AppDispatch,
  AppState,
  AppStore,
  AppThunk,
  OutgoingCommand,
  SendCommand
} from './types';

export const useAppSelector: TypedUseSelectorHook<AppState> = useSelector;
export const useAppDispatch: () => AppDispatch = useDispatch;
