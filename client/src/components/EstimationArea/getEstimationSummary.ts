import type {CardConfig} from '@poinz/shared';

export interface EstimationSummary {
  lowest: number | undefined;
  highest: number | undefined;
  average: number | undefined;
  recommendation: number | undefined;
  estimationCount: number;
  estimatedValues: Record<number, number>; // maps estimation value to the number of users that estimated this value
}

/**
 * @param estmForOneStory The estimation object from the redux state, mapping userIds (keys) to  {estimation values and confidence}
 * @param cardConfig The card configuration array
 * @return Returns an array with two summaries!
 *      - First Summary is the default (ignoring confidence)
 *      - Second Summary is without "unsure" values
 */
export default function getEstimationSummary(
  estmForOneStory: Record<string, {value: number | string; confidence?: number}>,
  cardConfig: CardConfig
): [EstimationSummary, EstimationSummary] {
  const estmValues = Object.values(estmForOneStory);
  if (estmValues.length < 1) {
    const emptySummary: EstimationSummary = {
      lowest: undefined,
      highest: undefined,
      average: undefined,
      recommendation: undefined,
      estimationCount: 0,
      estimatedValues: {}
    };
    return [emptySummary, emptySummary];
  }

  const ignoringConfidEstmValues = estmValues.map((ev) => ev.value);
  const withoutUnsureEstmValues = estmValues
    .filter(
      (ev) => (ev.confidence !== undefined && ev.confidence >= 0) || ev.confidence === undefined
    )
    .map((ev) => ev.value);

  return [
    buildSummaryForValues(ignoringConfidEstmValues, cardConfig),
    buildSummaryForValues(withoutUnsureEstmValues, cardConfig)
  ];
}

function buildSummaryForValues(
  estmValues: (number | string)[],
  cardConfig: CardConfig
): EstimationSummary {
  const estimationValues = estmValues.map((value) => {
    if (typeof value === 'string') {
      return parseFloat(value);
    } else {
      return value;
    }
  });

  const estimatedValues = estimationValues.reduce<Record<number, number>>((result, current) => {
    if (result[current]) {
      result[current] = result[current] + 1;
    } else {
      result[current] = 1;
    }

    return result;
  }, {});

  const numericalAverage = average(estimationValues);

  return {
    average: numberRoundedTwoDigit(numericalAverage),
    recommendation: getRecommendation(numericalAverage, cardConfig),
    highest: Math.max(...estimationValues),
    lowest: Math.min(...estimationValues),
    estimationCount: estimationValues.length,
    estimatedValues
  };
}

function getRecommendation(
  numericalAverage: number | undefined,
  cardConfig: CardConfig
): number | undefined {
  if (numericalAverage === undefined) {
    return undefined; // no estimation to base a recommendation on
  }

  const cardValues = cardConfig.map((cc) => cc.value);
  cardValues.sort((cA, cB) => cA - cB); // sort values, lowest to highest

  // find first card that is higher than numerical average
  const cardHigherIndex = cardValues.findIndex((v) => v > numericalAverage);
  const cardHigher = cardValues[cardHigherIndex];
  const cardLower = cardValues[cardHigherIndex - 1];

  const diff = numericalAverage - cardLower; // "delta" between the next lower card value and the numerical average

  if (diff <= 0.1 * cardLower) {
    return cardLower; // if the numerical average is within 10% of the lower card value, take the lower card
  } else {
    return cardHigher; // otherwise (most of the cases!) take the next higher card.
  }
}

const average = (values: number[]): number | undefined => {
  const positiveValuesOnly = values.filter((v) => v >= 0);
  if (positiveValuesOnly.length < 1) {
    return undefined;
  }
  return positiveValuesOnly.reduce((a, b) => a + b) / positiveValuesOnly.length;
};

const numberRoundedTwoDigit = (number: number | undefined): number | undefined =>
  typeof number !== 'undefined' ? parseFloat(number.toFixed(2)) : undefined;
