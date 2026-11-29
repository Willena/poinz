import {useContext} from 'react';

import {L10nContext} from '../../services/l10n';

interface BacklogModeButtonsProps {
  onShowBacklog: () => void;
  onShowTrash: () => void;
  trashShown?: boolean;
  trashedStoriesCount: number;
  activeStoriesCount: number;
}

const BacklogModeButtons = ({
  onShowBacklog,
  onShowTrash,
  trashShown,
  trashedStoriesCount,
  activeStoriesCount
}: BacklogModeButtonsProps) => {
  const {t} = useContext(L10nContext);
  return (
    <div className="pure-g">
      <button
        title={t('backlog')}
        type="button"
        className={'pure-u-1-2 pure-button pure-button-stripped ' + (trashShown ? '' : 'active')}
        onClick={onShowBacklog}
        data-testid="backlogModeActiveStories"
      >
        <i className="icon-list-bullet"></i> {t('backlog')} ({activeStoriesCount})
      </button>
      <button
        title={t('trash')}
        type="button"
        className={'pure-u-1-2 pure-button pure-button-stripped ' + (trashShown ? 'active' : '')}
        onClick={onShowTrash}
        data-testid="backlogModeTrashedStories"
      >
        <i className="icon-trash-empty"></i> {t('trash')} ({trashedStoriesCount})
      </button>
    </div>
  );
};

export default BacklogModeButtons;
