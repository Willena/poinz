import {createSelector} from 'reselect';

import type {AppState} from '../types';
import type {ClientStory} from './storiesReducer';

export const getStoriesById = (state: AppState): Record<string, ClientStory> =>
  state.stories.storiesById;
export const getSelectedStoryId = (state: AppState): string | null | undefined =>
  state.stories.selectedStoryId;
export const getStoryById = (state: AppState, storyId: string): ClientStory | undefined =>
  state.stories.storiesById[storyId];

/**
 * Returns active stories as array. Never returns undefined.
 */
export const getActiveStories = createSelector([getStoriesById], (stories): ClientStory[] =>
  stories ? Object.values(stories).filter((s) => !s.trashed) : []
);

/**
 * Returns trashed stories as array. Never returns undefined.
 */
export const getTrashedStories = createSelector([getStoriesById], (stories): ClientStory[] =>
  stories ? Object.values(stories).filter((s) => s.trashed) : []
);

/**
 * Returns active & trashed stories that have a consensus value. Never returns undefined. will potentially return an empty array.
 */
export const getAllStoriesWithConsensus = createSelector(
  [getActiveStories, getTrashedStories],
  (active, trashed): ClientStory[] =>
    active.filter(hasStoryConsensus).concat(trashed.filter(hasStoryConsensus))
);

/**
 * Returns only active stories that have a consensus value. Never returns undefined. will potentially return an empty array.
 */
export const getActiveStoriesWithConsensus = createSelector(
  [getActiveStories],
  (active): ClientStory[] => active.filter(hasStoryConsensus)
);

export const getAllStoriesWithoutConsensus = createSelector(
  [getActiveStories, getTrashedStories],
  (active, trashed): ClientStory[] =>
    active.filter((s) => !hasStoryConsensus(s)).concat(trashed.filter((s) => !hasStoryConsensus(s)))
);

export const getActiveStoriesWithoutConsensus = createSelector(
  [getActiveStories],
  (active): ClientStory[] => active.filter((s) => !hasStoryConsensus(s))
);

/**
 * Returns true if our room contains stories and a story is selected.
 * False otherwise
 */
export const isAStorySelected = createSelector(
  [getSelectedStoryId, getStoriesById],
  (selectedStoryId, stories): boolean => !!(stories && selectedStoryId && stories[selectedStoryId])
);

/**
 * Get the currently selected story.
 * Might return undefined!
 */
export const getSelectedStory = createSelector(
  [getSelectedStoryId, getStoriesById],
  (selectedStoryId, stories): ClientStory | undefined =>
    stories && selectedStoryId ? stories[selectedStoryId] : undefined
);

/**
 * Returns true if our room contains stories, and a story is selected and this story was estimated with consensus (all values the same).
 * False otherwise
 */
export const hasSelectedStoryConsensus = createSelector(
  [getSelectedStory],
  (selectedStory): boolean => !!selectedStory && hasStoryConsensus(selectedStory)
);

/**
 * Returns the consensusValue for the selected story (if our room contains stories, and a story is selected and this story was estimated with consensus (all values the same))
 * Returns undefined if above preconditions are not met.
 */
export const getSelectedStoryConsensusValue = createSelector(
  [getSelectedStory],
  (selectedStory): number | undefined =>
    selectedStory && hasStoryConsensus(selectedStory) ? selectedStory.consensus : undefined
);

/**
 * technically not a selector. pass in the story (not the whole state)
 *
 * value could be "0" which is falsy, check for undefined
 */
export const hasStoryConsensus = (story: ClientStory): story is ClientStory & {consensus: number} =>
  story.consensus !== undefined && story.consensus !== null;
