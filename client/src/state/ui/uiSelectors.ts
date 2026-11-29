import type {AppState} from '../types';
import type {SidebarKey} from '../actions/uiStateActions';

export const getCurrentSidebarIfAny = (state: AppState): SidebarKey | undefined => state.ui.sidebar;

export const isBacklogShown = (state: AppState): boolean => !!state.ui.backlogShown;

export const getBacklogWidth = (state: AppState): number => state.ui.backlogWidth;

export const hasApplause = (state: AppState): boolean => !!state.ui.applause;

export const hasUnseenError = (state: AppState): boolean => state.ui.unseenError;

export const getSidePanelUrl = (state: AppState): string | undefined => state.ui.sidePanelUrl;

export const getSidePanelLinkPatterns = (state: AppState): string[] =>
  state.ui.sidePanelLinkPatterns;
