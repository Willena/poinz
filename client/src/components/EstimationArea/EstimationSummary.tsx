import {useContext, useState} from 'react';
import type {Uuid} from '@poinz/shared';

import {useAppDispatch, useAppSelector} from '../../state/hooks';
import {L10nContext} from '../../services/l10n';
import getEstimationSummary from './getEstimationSummary';
import {getUserCount} from '../../state/users/usersSelectors';
import {getEstimationsForCurrentlySelectedStory} from '../../state/estimations/estimationsSelectors';
import {settleEstimation} from '../../state/actions/commandActions';
import {
  getSelectedStoryConsensusValue,
  getSelectedStoryId
} from '../../state/stories/storiesSelectors';
import {getCardConfigInOrder, getMatchingCardConfig} from '../../state/room/roomSelectors';

import EstimationSummaryCard from './EstimationSummaryCard';
import ValueBadge from '../common/ValueBadge';

import {StyledCardsWrapper, StyledEstimationSummary, StyledEstimationSummaryList} from './_styled';

const useEstimationSummary = () => {
  const dispatch = useAppDispatch();
  const estimations = useAppSelector(getEstimationsForCurrentlySelectedStory);
  const cardConfig = useAppSelector(getCardConfigInOrder);
  const storyId = useAppSelector(getSelectedStoryId);
  const usersInRoomCount = useAppSelector(getUserCount);
  const withConfidence = useAppSelector((state) => state.room.withConfidence);
  const consensusValue = useAppSelector(getSelectedStoryConsensusValue);

  const summaries = useAppSelector((state) =>
    getEstimationSummary(estimations, cardConfig).map((summary) => ({
      ...summary,
      recommendationCard:
        summary.recommendation !== undefined
          ? getMatchingCardConfig(state, summary.recommendation)
          : undefined
    }))
  );

  const handleSettleEstimation = (storyId: Uuid, value: number) => {
    dispatch(settleEstimation(storyId, value));
  };

  return {
    storyId,
    usersInRoomCount,
    cardConfig,
    summaries,
    withConfidence,
    consensusValue,
    handleSettleEstimation
  };
};

const EstimationSummary = () => {
  const {t} = useContext(L10nContext);
  const [includeUnsureEstimations, setIncludeUnsureEstimations] = useState(true);

  const {
    storyId,
    usersInRoomCount,
    cardConfig,
    summaries,
    withConfidence,
    consensusValue,
    handleSettleEstimation
  } = useEstimationSummary();

  const summary = includeUnsureEstimations ? summaries[0] : summaries[1];
  const allValuesSame = Object.keys(summary.estimatedValues).length === 1;
  const settled = consensusValue !== undefined && !allValuesSame;

  const onCardClick = (value: number) => {
    if (storyId) {
      handleSettleEstimation(storyId, value);
    }
  };

  return (
    <StyledEstimationSummary data-testid="estimationSummary">
      <h5>{t('estimationSummary')}</h5>

      {withConfidence && (
        <p
          onClick={() => setIncludeUnsureEstimations(!includeUnsureEstimations)}
          className="clickable"
        >
          <i className={includeUnsureEstimations ? 'icon-check' : 'icon-check-empty'}></i>{' '}
          {t('includeUnsureEstimations')}
        </p>
      )}

      <StyledEstimationSummaryList>
        <span>
          {t('usersEstimated', {count: summary.estimationCount, total: usersInRoomCount})}
        </span>

        {!allValuesSame && (
          <span>
            {t('numericalAverage', {
              value: typeof summary.average !== 'undefined' ? summary.average : '-'
            })}
          </span>
        )}

        {summary.recommendation !== undefined &&
          summary.recommendationCard !== undefined &&
          !allValuesSame && (
            <span>
              {t('recommendation')}
              <ValueBadge cardValue={summary.recommendation} />
            </span>
          )}

        {allValuesSame && <span>{t('consensusAchieved')}</span>}
        {settled && (
          <span>
            {t('settledOn')}
            <ValueBadge cardValue={consensusValue} />
          </span>
        )}
      </StyledEstimationSummaryList>

      <StyledCardsWrapper>
        {cardConfig.map((cardConfig) => (
          <EstimationSummaryCard
            t={t}
            onClick={() => onCardClick(cardConfig.value)}
            key={'mini-card_' + cardConfig.value}
            cardCfg={cardConfig}
            count={summary.estimatedValues[cardConfig.value]}
          />
        ))}
      </StyledCardsWrapper>
    </StyledEstimationSummary>
  );
};

export default EstimationSummary;
