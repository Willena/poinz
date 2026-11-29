import type {AppState} from '../types';
import type {ActionLogState} from './actionLogReducer';

export const getActionLog = (state: AppState): ActionLogState => state.actionLog;
