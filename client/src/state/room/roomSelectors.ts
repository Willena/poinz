import type {CardConfig, CardConfigItem} from '@poinz/shared';

import {COLOR_WARNING} from '../../components/colors';
import type {AppState} from '../types';

export const getRoomId = (state: AppState): string | undefined => state.room.roomId;
export const getCardConfigInOrder = (state: AppState): CardConfig => state.room.cardConfig.ordered;

/**
 * Returns the matching cardConfig (consisting of color, label and value) for the given numerical value.
 * Will never return undefined.
 */
export const getMatchingCardConfig = (state: AppState, numericValue: number): CardConfigItem => {
  const match = state.room.cardConfig.byValue[numericValue];

  if (match) {
    return match;
  }

  return {
    value: numericValue,
    label: `${numericValue} !`,
    color: COLOR_WARNING
  };
};
