import {useContext} from 'react';

import {L10nContext} from '../../services/l10n';
import type {TranslateFunction} from '../../services/l10n';
import {useAppSelector} from '../../state/hooks';
import {getActionLog} from '../../state/actionLog/actionLogSelectors';
import appConfig from '../../services/appConfig';
import JoinRoomForm from './JoinRoomForm';
import GithubRibbon from './GithubRibbon';
import {getJoinRoomId} from '../../state/joining/joiningSelectors';
import Changelog from '../common/Changelog';

import {
  StyledActionLog,
  StyledEyecatcher,
  StyledLandingInner,
  StyledLanding,
  StyledLoadingSpinner,
  StyledInfoText
} from './_styled';

/**
 * The "landing" page where the user can enter a room name to join
 */
const Landing = () => {
  const {t} = useContext(L10nContext);
  const actionLog = useAppSelector(getActionLog);
  const pendingJoin = useAppSelector((state) => !!getJoinRoomId(state));

  if (pendingJoin) {
    return (
      <StyledLanding>
        <GithubRibbon />
        <StyledLandingInner>
          <Loader t={t} />
        </StyledLandingInner>
      </StyledLanding>
    );
  }

  return (
    <StyledLanding>
      <GithubRibbon />
      <StyledLandingInner>
        <JoinRoomForm />

        <StyledEyecatcher>
          <StyledInfoText $small={true}>
            <i className="icon-attention"></i>
            {t('disclaimer')}
          </StyledInfoText>
        </StyledEyecatcher>

        {actionLog?.length > 0 && (
          <StyledEyecatcher>
            <StyledActionLog>
              {actionLog.map((entry, index) => (
                <li key={`logline_${index}`}>
                  <span>{entry.tstamp}</span>
                  <span>{entry.message}</span>
                </li>
              ))}
            </StyledActionLog>
          </StyledEyecatcher>
        )}

        <StyledEyecatcher>
          <Changelog changelog={appConfig.changeLog} />
        </StyledEyecatcher>
      </StyledLandingInner>
    </StyledLanding>
  );
};

interface LoaderProps {
  t: TranslateFunction;
}

const Loader = ({t}: LoaderProps) => (
  <StyledLoadingSpinner>
    <div>{t('loading')}</div>
    <div className="waiting-spinner"></div>
  </StyledLoadingSpinner>
);

export default Landing;
