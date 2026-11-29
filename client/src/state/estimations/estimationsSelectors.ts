import {createSelector} from 'reselect';

import type {AppState} from '../types';
import {getOwnUserId} from '../users/usersSelectors';
import {getSelectedStoryId, getStoriesById} from '../stories/storiesSelectors';
import type {EstimationsState, StoryEstimations, UserEstimation} from './estimationsReducer';

export const getEstimations = (state: AppState): EstimationsState => state.estimations;

/**
 * Returns own estimate for the currently selectedStory. Can return undefined.
 */
export const getOwnEstimate = createSelector(
  [getSelectedStoryId, getEstimations, getOwnUserId],
  (selectedStoryId, estimations, ownUserId): UserEstimation | undefined =>
    selectedStoryId && ownUserId ? estimations?.[selectedStoryId]?.[ownUserId] : undefined
);

/**
 * Returns the estimations (userId -> estimation) for the currently selected story. Never returns undefined.
 */
export const getEstimationsForCurrentlySelectedStory = createSelector(
  [getSelectedStoryId, getEstimations],
  (selectedStoryId, estimations): StoryEstimations =>
    (selectedStoryId && estimations?.[selectedStoryId]) || {}
);

export const isThisStoryEstimated = (state: AppState, storyId: string): boolean => {
  const estimations = getEstimations(state);
  const estimationsOfStory = estimations[storyId];
  return !!estimationsOfStory && Object.keys(estimationsOfStory).length > 0;
};

/**
 * Find the id of the "next story to estimate":
 * - Look through the backlog of active (=untrashed) stories, find the first one that is not revealed.
 * - If all are revealed, find the first one without consensus.
 * - Else, return undefined.
 *
 */
export const findNextStoryIdToEstimate = createSelector(
  [getSelectedStoryId, getStoriesById],
  (selectedStoryId, stories): string | undefined => {
    const storyArray = Object.values(stories);

    const nextUnrevealedStory = storyArray.find(
      (stry) => !stry.trashed && !stry.revealed && stry.id !== selectedStoryId
    );
    if (nextUnrevealedStory) {
      return nextUnrevealedStory.id;
    }

    const nextStoryWithoutConsensus = storyArray.find(
      (stry) => !stry.trashed && !stry.consensus && stry.id !== selectedStoryId
    );
    if (nextStoryWithoutConsensus) {
      return nextStoryWithoutConsensus.id;
    }
    return undefined;
  }
);
