/*
 * in our frontend, we store stories as object (key is the story's id). this differs from the Poinz Backend, where "stories" is a array...
 */
import type {Story} from '@poinz/shared';

import {EVENT_ACTION_TYPES, ROOM_STATE_FETCHED} from '../actions/eventActions';
import {STORY_EDIT_MODE_CANCELLED, STORY_EDIT_MODE_ENTERED} from '../actions/uiStateActions';
import type {AppAction} from '../types';

/**
 * A story in our state: the backend's story, but without estimations & estimationsConfidence (kept separate, see estimationsReducer), plus some ui state.
 */
export interface ClientStory extends Omit<Story, 'estimations' | 'estimationsConfidence'> {
  editMode?: boolean;
  /**
   * Is never set by any reducer. (Only read when restoring a story, see "restoreStory" action creator.)
   */
  trashedAt?: number;
}

export interface StoriesState {
  selectedStoryId: string | null | undefined;
  storiesById: Record<string, ClientStory>;
}

export const storiesInitialState: StoriesState = {
  selectedStoryId: undefined,
  storiesById: {}
};

/**
 * @param state The "stories" portion of the redux state
 * @param action
 * @param ownUserId
 */
export default function storiesReducer(
  state: StoriesState = storiesInitialState,
  action: AppAction,
  ownUserId?: string
): StoriesState {
  switch (action.type) {
    case ROOM_STATE_FETCHED:
      return {
        ...state,
        selectedStoryId: action.room.selectedStory,
        storiesById: indexStories(action.room.stories)
      };

    // joining and leaving
    case EVENT_ACTION_TYPES.joinedRoom: {
      if (action.ourJoin) {
        return {
          ...state,
          selectedStoryId: action.event.payload.selectedStory,
          storiesById: indexStories(action.event.payload.stories)
        };
      } else {
        return state;
      }
    }
    case EVENT_ACTION_TYPES.leftRoom: {
      if (action.event.userId === ownUserId) {
        return {...storiesInitialState};
      } else {
        return state;
      }
    }
    case EVENT_ACTION_TYPES.kicked: {
      if (action.event.payload.userId === ownUserId) {
        return {...storiesInitialState};
      } else {
        return state;
      }
    }

    // stories / backlog modifications
    case EVENT_ACTION_TYPES.storyAdded:
      return modifyStory(state, action.event.payload.storyId, () => ({
        id: action.event.payload.storyId,
        title: action.event.payload.title,
        description: action.event.payload.description,
        createdAt: action.event.payload.createdAt
      }));
    case EVENT_ACTION_TYPES.storyChanged:
      return modifyStory(state, action.event.payload.storyId, (story) => ({
        ...story,
        title: action.event.payload.title,
        description: action.event.payload.description,
        editMode: false
      }));
    case EVENT_ACTION_TYPES.storyTrashed:
      return modifyStory(state, action.event.payload.storyId, (story) => ({
        ...story,
        trashed: true,
        editMode: false
      }));
    case EVENT_ACTION_TYPES.storyRestored:
      return modifyStory(state, action.event.payload.storyId, (story) => ({
        ...story,
        trashed: false
      }));
    case EVENT_ACTION_TYPES.storyDeleted: {
      const modifiedStoriesById = {...state.storiesById};
      delete modifiedStoriesById[action.event.payload.storyId];
      return {
        ...state,
        storiesById: modifiedStoriesById
      };
    }
    case EVENT_ACTION_TYPES.sortOrderSet: {
      const modifiedStories = Object.values(state.storiesById).map((stateStory) => {
        const sortOrderIndex = action.event.payload.sortOrder.indexOf(stateStory.id);
        const sortOrder = sortOrderIndex < 0 || stateStory.trashed ? undefined : sortOrderIndex;

        return {
          ...stateStory,
          sortOrder
        };
      });

      return {
        ...state,
        storiesById: indexStories(modifiedStories)
      };
    }

    // selecting and estimating.
    // Note:  actual estimation values are separate on own portion of redux state, here we track status of the story itself
    case EVENT_ACTION_TYPES.storySelected:
      return {...state, selectedStoryId: action.event.payload.storyId};
    case EVENT_ACTION_TYPES.consensusAchieved:
      return modifyStory(state, action.event.payload.storyId, (story) => ({
        ...story,
        consensus: action.event.payload.value
      }));
    case EVENT_ACTION_TYPES.storyValueSet:
      return modifyStory(state, action.event.payload.storyId, (story) => ({
        ...story,
        consensus: action.event.payload.value,
        revealed: true
      }));
    case EVENT_ACTION_TYPES.revealed:
      return modifyStory(state, action.event.payload.storyId, (story) => ({
        ...story,
        revealed: true
      }));
    case EVENT_ACTION_TYPES.newEstimationRoundStarted:
      return modifyStory(state, action.event.payload.storyId, (story) => ({
        ...story,
        revealed: false,
        consensus: undefined
      }));

    // ui state flags
    case STORY_EDIT_MODE_ENTERED:
      return modifyStory(state, action.storyId, (story) => ({
        ...story,
        editMode: true
      }));
    case STORY_EDIT_MODE_CANCELLED: {
      return modifyStory(state, action.storyId, (story) => ({
        ...story,
        editMode: false
      }));
    }
  }

  return state;
}

/**
 * Index given stories array by storyId into a map.
 * In our frontend the stories are not held as array, but as map. Estimations & Estimations-Confidence are deleted (kept separate)
 *
 * @param storiesArray Array of story objects as in payload of backend events (or from our state)
 */
function indexStories(
  storiesArray:
    | (ClientStory & Partial<Pick<Story, 'estimations' | 'estimationsConfidence'>>)[]
    | undefined
): Record<string, ClientStory> {
  return (storiesArray || []).reduce<Record<string, ClientStory>>((total, stry) => {
    const storyCopy = {...stry};
    delete storyCopy.estimations;
    delete storyCopy.estimationsConfidence;
    total[stry.id] = storyCopy;
    return total;
  }, {});
}

/**
 * Modify one story in the state
 *
 * @param state the "stories" part of the redux state
 * @param storyId
 * @param modifier Will be invoked with the matching story from the state (which can be undefined, if no such story is in the state)
 */
function modifyStory(
  state: StoriesState,
  storyId: string,
  modifier: (story: ClientStory) => ClientStory
): StoriesState {
  const modifiedStory = modifier(state.storiesById[storyId]);

  return {
    ...state,
    storiesById: {
      ...state.storiesById,
      [storyId]: modifiedStory
    }
  };
}
