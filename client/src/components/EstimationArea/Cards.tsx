import {useState} from 'react';

import {useAppDispatch, useAppSelector} from '../../state/hooks';
import Card from './Card';

import {StyledCards, StyledCardsWrapper} from './_styled';
import {getOwnEstimate} from '../../state/estimations/estimationsSelectors';
import {getCardConfigInOrder} from '../../state/room/roomSelectors';
import {clearStoryEstimate, giveStoryEstimate} from '../../state/actions/commandActions';
import ConfidenceButtons from './ConfidenceButtons';

/**
 * All estimation cards on the board, where the user can choose/vote/estimate.
 *
 * (number of available cards and their value is set in cardConfig)
 */
const Cards = () => {
  const dispatch = useAppDispatch();
  const withConfidence = useAppSelector((state) => state.room.withConfidence);
  const cardConfig = useAppSelector(getCardConfigInOrder);
  const ownEstimate = useAppSelector(getOwnEstimate);

  const ownEstimateValue = ownEstimate?.value;
  const [confidence, setConfidence] = useState(0);

  const onConfidenceChange = (conf: number) => {
    setConfidence(conf);
    if (ownEstimate !== undefined) {
      dispatch(giveStoryEstimate(ownEstimate.value, conf));
    }
  };

  const onCardClick = (value: number) => {
    if (ownEstimate && ownEstimate.value === value) {
      dispatch(clearStoryEstimate());
    } else {
      dispatch(giveStoryEstimate(value, confidence));
    }
  };

  return (
    <StyledCards>
      {withConfidence && (
        <ConfidenceButtons
          onConfidenceChange={onConfidenceChange}
          selectedConfidence={confidence}
        />
      )}

      <StyledCardsWrapper>
        {cardConfig.map((config) => (
          <Card
            key={'card_' + config.value}
            cardCfg={config}
            isSelected={ownEstimateValue === config.value}
            onClick={() => onCardClick(config.value)}
          />
        ))}
      </StyledCardsWrapper>
    </StyledCards>
  );
};

export default Cards;
