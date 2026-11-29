import type {TranslateFunction} from '../../services/l10n';

import {StyledEditFormButtonGroup} from './_styled';

interface StoryEditFormButtonGroupProps {
  t: TranslateFunction;
  onSave: () => void;
  onCancel: () => void;
}

const StoryEditFormButtonGroup = ({t, onSave, onCancel}: StoryEditFormButtonGroupProps) => (
  <StyledEditFormButtonGroup className="pure-g ">
    <div className="pure-u-1-2">
      <button type="button" className="pure-button pure-input-1" onClick={onCancel}>
        {t('cancel')}
        <i className="icon-cancel button-icon-right"></i>
      </button>
    </div>
    <div className="pure-u-1-2">
      <button
        type="button"
        className="pure-button pure-input-1 pure-button-primary"
        onClick={onSave}
        data-testid="saveStoryChangesButton"
      >
        {t('save')}
        <i className="icon-floppy button-icon-right"></i>
      </button>
    </div>
  </StyledEditFormButtonGroup>
);

export default StoryEditFormButtonGroup;
