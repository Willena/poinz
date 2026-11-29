import {useContext} from 'react';

import {SIDEBAR_ACTIONLOG} from '../../state/actions/uiStateActions';
import {getActionLog} from '../../state/actionLog/actionLogSelectors';
import {getCurrentSidebarIfAny} from '../../state/ui/uiSelectors';
import {L10nContext} from '../../services/l10n';
import {useAppSelector} from '../../state/hooks';

import {
  StyledActionLogInner,
  StyledActionLogList,
  StyledActionLog,
  StyledActionLogListItem
} from './_styled';

/**
 * The ActionLog displays a chronological list of "actions" (backend events)
 */
const ActionLog = () => {
  const {t} = useContext(L10nContext);
  const shown = useAppSelector((state) => getCurrentSidebarIfAny(state) === SIDEBAR_ACTIONLOG);
  const actionLog = useAppSelector(getActionLog);

  return (
    <StyledActionLog $shown={shown}>
      <h4>{t('log')}</h4>

      <StyledActionLogInner>
        <StyledActionLogList>
          {actionLog.map((entry) => (
            <StyledActionLogListItem $isError={entry.isError} key={`logline_${entry.logId}`}>
              <span>{entry.tstamp}</span>
              <span style={{whiteSpace: 'pre-line'}}>{entry.message}</span>
            </StyledActionLogListItem>
          ))}
        </StyledActionLogList>
      </StyledActionLogInner>
    </StyledActionLog>
  );
};

export default ActionLog;
