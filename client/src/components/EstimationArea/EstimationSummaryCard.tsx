import type {CardConfigItem} from '@poinz/shared';

import type {TranslateFunction} from '../../services/l10n';

import {StyledEstmSummCard, StyledEstmSummCardInner} from './_styled';

interface EstimationSummaryCardProps {
  t: TranslateFunction;
  cardCfg: CardConfigItem;
  count: number | undefined;
  onClick: () => void;
}

/**
 * One card in the estimation summary
 */
const EstimationSummaryCard = ({t, cardCfg, count, onClick}: EstimationSummaryCardProps) => {
  return (
    <StyledEstmSummCard
      data-testid={`summaryCard.${cardCfg.value}`}
      onClick={onClick}
      $clickable={true}
      title={t('settle', {label: cardCfg.label})}
    >
      <StyledEstmSummCardInner $wasEstimated={!!count} $cardColor={cardCfg.color}>
        {cardCfg.label}
        {count && <span>{count}</span>}
      </StyledEstmSummCardInner>
    </StyledEstmSummCard>
  );
};

export default EstimationSummaryCard;
