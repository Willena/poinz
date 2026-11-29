import type {CardConfigItem} from '@poinz/shared';

import {useAppSelector} from '../../state/hooks';
import {isThisCardWaiting} from '../../state/commandTracking/commandTrackingSelectors';

import {StyledCard, StyledCardInner} from './_styled';

interface CardProps {
  cardCfg: CardConfigItem;
  isSelected: boolean;
  onClick: () => void;
}

/**
 * One estimation card on the board.
 */
const Card = ({isSelected, cardCfg, onClick}: CardProps) => {
  const isWaiting = useAppSelector((state) => isThisCardWaiting(state, cardCfg.value));

  return (
    <StyledCard onClick={onClick} data-testid={'estimationCard.' + cardCfg.value}>
      <StyledCardInner
        className={isWaiting ? 'waiting-spinner' : ''}
        $cardColor={cardCfg.color}
        $selected={isSelected}
      >
        {cardCfg.label}
      </StyledCardInner>
    </StyledCard>
  );
};

export default Card;
