import type {AppState} from '../types';
import type {JoinUserdata} from './joiningReducer';

export const getJoinUserdata = (state: AppState): JoinUserdata => state.joining.userdata;

export const getJoinRoomId = (state: AppState): string | undefined => state.joining.roomId;

export const getPendingJoinCommandId = (state: AppState): string | undefined =>
  state.joining.pendingJoinCommandId;

export const hasJoinFailedAuth = (state: AppState): boolean => !!state.joining.authFailed;
