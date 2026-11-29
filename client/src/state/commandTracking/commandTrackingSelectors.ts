import {createSelector} from 'reselect';
import type {AnyCommand, CommandName, SetStoryValueCommandPayload} from '@poinz/shared';

import type {AppState} from '../types';
import {getOwnEstimate} from '../estimations/estimationsSelectors';

/**
 * The (pending) command with the given name
 */
type PendingCommand<N extends CommandName> = Extract<AnyCommand, {name: N}>;

const getPendingCmds = (state: AppState): Record<string, AnyCommand> =>
  state.commandTracking.pendingCommands;

/**
 * Returns pending commands as array. Never returns undefined.
 */
const getPendingCmdsAsArray = createSelector([getPendingCmds], (pendingCmds): AnyCommand[] =>
  Object.values(pendingCmds || {})
);

/**
 * Returns true if this card (specified by its value) should be shown "waiting".
 * (either because you just estimated or cleared your estimation)
 */
export const isThisCardWaiting = (state: AppState, cardValue: number): boolean => {
  return isGivingEstimate(state, cardValue) || isClearingEstimate(state, cardValue);
};

const isGivingEstimate = (state: AppState, cardValue: number): boolean => {
  const pendingEstimationCommand = getMatchingPendingCommand(state, 'giveStoryEstimate');
  const estimationWaiting = pendingEstimationCommand
    ? pendingEstimationCommand.payload.value
    : undefined;

  return cardValue === estimationWaiting;
};

const isClearingEstimate = (state: AppState, cardValue: number): boolean => {
  const hasPendingClearCommand = hasMatchingPendingCommand(state, 'clearStoryEstimate');
  const ownEstimate = getOwnEstimate(state);
  const hasEstimate = ownEstimate !== undefined;
  return hasPendingClearCommand && hasEstimate && cardValue === ownEstimate.value;
};

/**
 * Will return an array of objects containing "storyId" and "value" for every currently pending "setStoryValue" command.
 * Array can of course be empty. Array will most probably contain one story at a time (if any).
 */
export const getStoriesWithPendingSetValueCommand = (
  state: AppState
): SetStoryValueCommandPayload[] => {
  const pendingSetValueCommands = getAllMatchingPendingCommands(state, 'setStoryValue');
  if (!pendingSetValueCommands || pendingSetValueCommands.length < 1) {
    return [];
  }

  return pendingSetValueCommands.map((sCmd) => sCmd.payload);
};

/**
 * Returns true if this story (in the backlog) (specified by its id) should be shown "waiting".
 * (either because you selected it or trashed it)
 */
export const isThisStoryWaiting = (state: AppState, storyId: string): boolean => {
  const pendingSelectCommands = getAllMatchingPendingCommands(state, 'selectStory');
  const pendingTrashCommand = getAllMatchingPendingCommands(state, 'trashStory');

  return !!(
    pendingSelectCommands.find((cmd) => cmd.payload.storyId === storyId) ||
    pendingTrashCommand.find((cmd) => cmd.payload.storyId === storyId)
  );
};

/**
 * Returns true if this story (in edit mode in the backlog) (specified by its id) should be shown "waiting".
 * (because you saved your changes (= sent changeStory command))
 */
export const isThisStoryEditFormWaiting = (state: AppState, storyId: string): boolean => {
  const pendingChangeCommands = getAllMatchingPendingCommands(state, 'changeStory');
  return !!pendingChangeCommands.find((cmd) => cmd.payload.storyId === storyId);
};

/**
 * Returns true if the client is currently waiting for a (event) response to a sent command that matches the given commandName
 */
export const hasMatchingPendingCommand = (state: AppState, commandName: CommandName): boolean =>
  !!getMatchingPendingCommand(state, commandName);

/**
 * Returns a matching pending command that was sent by this client (the client is currently waiting for a (event) response).
 * Can also return undefined
 */
const getMatchingPendingCommand = <N extends CommandName>(
  state: AppState,
  commandName: N
): PendingCommand<N> | undefined =>
  getPendingCmdsAsArray(state).find((cmd): cmd is PendingCommand<N> => cmd.name === commandName);

/**
 * Returns all matching pending commands for the given commandName.
 * Can return an empty array. never returns undefined.
 */
const getAllMatchingPendingCommands = <N extends CommandName>(
  state: AppState,
  commandName: N
): PendingCommand<N>[] =>
  getPendingCmdsAsArray(state).filter((cmd): cmd is PendingCommand<N> => cmd.name === commandName);
