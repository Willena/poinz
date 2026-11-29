import {StyledValueBadge} from './_styled';
import {getMatchingCardConfig} from '../../state/room/roomSelectors';
import {useAppSelector} from '../../state/hooks';

interface ValueBadgeProps {
  cardValue: number;
}

const ValueBadge = ({cardValue}: ValueBadgeProps) => {
  const cardConfigItem = useAppSelector((state) => getMatchingCardConfig(state, cardValue));

  return (
    <StyledValueBadge
      $cardColor={cardConfigItem && cardConfigItem.color}
      data-testid="cardValueBadge"
    >
      <div>{cardConfigItem.label}</div>
    </StyledValueBadge>
  );
};

export default ValueBadge;
