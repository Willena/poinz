import type {Story} from '@poinz/shared';

import {EVENT_ACTION_TYPES, ROOM_STATE_FETCHED} from '../actions/eventActions';
import type {AppAction} from '../types';

export interface UserEstimation {
  value: number;
  confidence: number;
}

/**
 * The estimations for one story: maps userId -> estimation
 */
export type StoryEstimations = Record<string, UserEstimation>;

/**
 * Maps storyId -> estimations of that story. (Is undefined for a story, for which a new estimation round was started)
 */
export type EstimationsState = Record<string, StoryEstimations | undefined>;

export const estimationsInitialState: EstimationsState = {};

/**
 * @param state The "estimations" portion of the redux state
 * @param action
 * @param ownUserId
 */
export default function estimationsReducer(
  state: EstimationsState = estimationsInitialState,
  action: AppAction,
  ownUserId?: string
): EstimationsState {
  switch (action.type) {
    case ROOM_STATE_FETCHED:
      return indexEstimations(action.room.stories);

    // joining and leaving
    case EVENT_ACTION_TYPES.joinedRoom: {
      if (action.ourJoin) {
        return indexEstimations(action.event.payload.stories);
      } else {
        return state;
      }
    }
    case EVENT_ACTION_TYPES.leftRoom: {
      if (action.event.userId === ownUserId) {
        return {...estimationsInitialState};
      } else {
        return state;
      }
    }
    case EVENT_ACTION_TYPES.kicked: {
      if (action.event.payload.userId === ownUserId) {
        return {...estimationsInitialState};
      } else {
        return state;
      }
    }

    // estimations
    case EVENT_ACTION_TYPES.storyEstimateGiven:
      return {
        ...state,
        [action.event.payload.storyId]: {
          ...state[action.event.payload.storyId],
          [action.event.userId]: {
            value: action.event.payload.value,
            confidence: action.event.payload.confidence || 0
          }
        }
      };
    case EVENT_ACTION_TYPES.storyEstimateCleared: {
      const modifiedEstimations = {...state[action.event.payload.storyId]};
      delete modifiedEstimations[action.event.userId];

      return {
        ...state,
        [action.event.payload.storyId]: modifiedEstimations
      };
    }
    case EVENT_ACTION_TYPES.newEstimationRoundStarted:
      return {
        ...state,
        [action.event.payload.storyId]: undefined
      };
  }

  return state;
}

/**
 * index estimations from given array of stories into a map: storyId -> EstimationsMap.
 * EstimationsMap is an object that maps userId -> value
 *
 * @param storiesArray Array of stories objects as in payload of backend events
 */
function indexEstimations(storiesArray: Story[] | undefined): EstimationsState {
  return (storiesArray || []).reduce<EstimationsState>((allEstimations, stry) => {
    const storyConfidences = stry.estimationsConfidence || {};

    allEstimations[stry.id] = Object.entries(stry.estimations).reduce<StoryEstimations>(
      (estmForOneStory, currentStoryEstmEntry) => {
        const userId = currentStoryEstmEntry[0];
        const estmValue = currentStoryEstmEntry[1];
        estmForOneStory[userId] = {value: estmValue, confidence: storyConfidences[userId] || 0};
        return estmForOneStory;
      },
      {}
    );
    return allEstimations;
  }, {});
}
