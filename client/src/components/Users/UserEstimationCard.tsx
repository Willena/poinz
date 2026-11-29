import React from 'react';
import type {CardConfigItem} from '@poinz/shared';

import type {UserEstimation} from '../../state/estimations/estimationsReducer';
import {
  StyledUserEstimation,
  StyledUserEstimationExcluded,
  StyledUserEstimationGiven
} from './_styled';

interface UserEstimationCardProps {
  isExcluded?: boolean;
  userEstimation?: UserEstimation;
  userHasEstimation: boolean;
  revealed?: boolean;
  matchingCardConfig?: CardConfigItem;
}

/**
 * The area below the users' avatar, showing either a card "backside" (during estimation)
 * the estimated value of this user (after reveal)
 * or even a invisible placeholder for excluded users
 */
const UserEstimationCard = ({
  isExcluded,
  userEstimation,
  userHasEstimation,
  revealed,
  matchingCardConfig
}: UserEstimationCardProps) => {
  const estimationValueToDisplay = userHasEstimation && revealed ? matchingCardConfig?.label : 'Z';

  if (isExcluded) {
    return (
      <StyledUserEstimationExcluded>
        <span>-</span>
      </StyledUserEstimationExcluded>
    );
  }

  if (!userHasEstimation || !userEstimation || !matchingCardConfig) {
    return (
      <StyledUserEstimation $revealed={revealed}>
        <span>{estimationValueToDisplay}</span>
      </StyledUserEstimation>
    );
  }

  const showConfidenceMarker = !!(revealed && userEstimation.confidence);
  const showHighConfMarker = showConfidenceMarker && userEstimation.confidence > 0;
  const showLowConfMarker = showConfidenceMarker && userEstimation.confidence < 0;

  return (
    <StyledUserEstimationGiven
      $revealed={revealed}
      $valueColor={matchingCardConfig.color}
      data-testid={`${revealed ? 'revealed.' : ''}userEstimationGiven.${matchingCardConfig.value}`}
    >
      {showHighConfMarker && (
        <React.Fragment>
          <i className="icon icon-attention-alt"></i>
          <i className="icon icon-attention-alt"></i>
        </React.Fragment>
      )}

      {showLowConfMarker && (
        <React.Fragment>
          <i className="icon icon-help-1"></i>
          <i className="icon icon-help-1"></i>
        </React.Fragment>
      )}

      {estimationValueToDisplay}
    </StyledUserEstimationGiven>
  );
};

export default UserEstimationCard;
