import {Fragment, useContext} from 'react';
import log from 'loglevel';

import {useAppDispatch, useAppSelector} from '../../state/hooks';
import {L10nContext} from '../../services/l10n';
import {newEstimationRound, reveal, selectNextStory} from '../../state/actions/commandActions';
import {findNextStoryIdToEstimate} from '../../state/estimations/estimationsSelectors';
import {getSelectedStory, hasStoryConsensus} from '../../state/stories/storiesSelectors';
import {getOwnUser} from '../../state/users/usersSelectors';
import {getMatchingCardConfig} from '../../state/room/roomSelectors';
import {hasApplause} from '../../state/ui/uiSelectors';
import Cards from './Cards';
import ValueBadge from '../common/ValueBadge';
import EstimationSummary from './EstimationSummary';
import EasterEgg from '../common/EasterEgg';
import StoryDescription from '../common/StoryDescription';

import {StyledStoryTitle} from '../_styled';
import {
  EstimationAreaButtons,
  StyledApplauseHighlight,
  StyledEstimation,
  StyledSelectedStory
} from './_styled';

/**
 * Displays
 * - the currently selected story
 * - a list of available cards if the user can currently give estimations.
 * - action buttons ("reveal manually" and "new round")
 *
 */
const EstimationArea = () => {
  const {t} = useContext(L10nContext);
  const dispatch = useAppDispatch();

  const selectedStory = useAppSelector(getSelectedStory);
  const isExcluded = useAppSelector((state) => getOwnUser(state)?.excluded);
  const consensusValue =
    selectedStory && hasStoryConsensus(selectedStory) ? selectedStory.consensus : undefined;
  const consensusCardConfig = useAppSelector((state) =>
    consensusValue !== undefined ? getMatchingCardConfig(state, consensusValue) : undefined
  );
  const applause = useAppSelector(hasApplause);
  const hasNextStory = useAppSelector((state) => !!findNextStoryIdToEstimate(state));
  const activeEasterEgg = useAppSelector((state) => state.ui.activeEasterEgg);

  if (!selectedStory) {
    log.error('No Story Selected! must not render EstimationArea');
    return null;
  }

  const userCanCurrentlyEstimate = !selectedStory.revealed && !isExcluded;

  const handleReveal = () => dispatch(reveal(selectedStory.id));
  const handleNewRound = () => dispatch(newEstimationRound(selectedStory.id));
  const handleSelectNextStory = () => dispatch(selectNextStory());

  const revealed = selectedStory.revealed;

  return (
    <StyledEstimation data-testid="estimationArea">
      <StyledSelectedStory data-testid="story">
        <StyledStoryTitle>
          {selectedStory.title}
          {consensusValue !== undefined && <ValueBadge cardValue={consensusValue} />}
        </StyledStoryTitle>

        <StoryDescription
          storyId={selectedStory.id}
          text={selectedStory.description ?? undefined}
          textExpandThreshold={500}
        />

        {consensusCardConfig && applause && (
          <StyledApplauseHighlight $color={consensusCardConfig.color} />
        )}
        {consensusCardConfig && activeEasterEgg && applause && (
          <EasterEgg activeEasterEgg={activeEasterEgg} />
        )}
      </StyledSelectedStory>

      {!revealed && (
        <EstimationAreaButtons $alignment="space-between">
          <button type="button" className="pure-button pure-button-primary" onClick={handleReveal}>
            {t('reveal')}
            <i className="icon-hand-paper-o button-icon-right"></i>
          </button>
        </EstimationAreaButtons>
      )}

      {revealed && (
        <Fragment>
          <EstimationAreaButtons $alignment="flex-end">
            <button
              type="button"
              className="pure-button pure-button-primary"
              onClick={handleNewRound}
              data-testid="newRoundButton"
            >
              {t('newRound')}
              <i className="icon-ccw button-icon-right"></i>
            </button>

            {hasNextStory && (
              <button
                type="button"
                className="pure-button pure-button-primary"
                onClick={handleSelectNextStory}
                data-testid="nextStoryButton"
              >
                {t('nextStory')}
                <i className="icon-right-big button-icon-right"></i>
              </button>
            )}
          </EstimationAreaButtons>

          <EstimationSummary />
        </Fragment>
      )}

      {userCanCurrentlyEstimate && <Cards />}
    </StyledEstimation>
  );
};

export default EstimationArea;
