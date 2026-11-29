import {useContext} from 'react';

import {L10nContext} from '../../services/l10n';
import {useAppDispatch, useAppSelector} from '../../state/hooks';
import {closeSidePanel} from '../../state/actions/uiStateActions';
import {getSidePanelUrl} from '../../state/ui/uiSelectors';

import {
  StyledSidePanel,
  StyledSidePanelFrame,
  StyledSidePanelHeader,
  StyledSidePanelHint
} from './_styled';

/**
 * Displays a link of a story description (see StoryDescription) in an iframe, next to the board.
 * Only links that match one of the configured patterns end up here.
 *
 * Note: The embedded site must allow to be framed (X-Frame-Options / Content-Security-Policy "frame-ancestors"),
 * we cannot detect if it does not. That's why there is always a link to open the page in a new tab.
 */
const SidePanel = () => {
  const {t} = useContext(L10nContext);
  const dispatch = useAppDispatch();
  const url = useAppSelector(getSidePanelUrl);

  if (!url) {
    return null;
  }

  return (
    <StyledSidePanel data-testid="sidePanel">
      <StyledSidePanelHeader>
        <span className="title" title={url}>
          {t('sidePanelTitle')}: {getHost(url)}
        </span>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          title={t('sidePanelOpenInNewTab')}
          data-testid="sidePanelOpenInNewTab"
        >
          <i className="icon-share"></i>
        </a>
        <i
          className="icon-cancel"
          title={t('sidePanelClose')}
          data-testid="sidePanelClose"
          onClick={() => dispatch(closeSidePanel())}
        ></i>
      </StyledSidePanelHeader>

      <StyledSidePanelFrame
        key={url}
        src={url}
        title={url}
        referrerPolicy="no-referrer"
        sandbox="allow-same-origin allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox"
      />
      <StyledSidePanelHint>{t('sidePanelHint')}</StyledSidePanelHint>
    </StyledSidePanel>
  );
};

export default SidePanel;

function getHost(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}
