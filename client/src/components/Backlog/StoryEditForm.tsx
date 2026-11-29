import {useState, useContext} from 'react';
import type {ChangeEvent} from 'react';

import {useAppDispatch, useAppSelector} from '../../state/hooks';
import type {ClientStory} from '../../state/stories/storiesReducer';

import {L10nContext} from '../../services/l10n';
import {cancelEditStory} from '../../state/actions/uiStateActions';
import {changeStory} from '../../state/actions/commandActions';
import {STORY_DESCRIPTION_MAX_LENGTH, STORY_TITLE_REGEX} from '../frontendInputValidation';
import {isThisStoryEditFormWaiting} from '../../state/commandTracking/commandTrackingSelectors';
import {getSelectedStoryId} from '../../state/stories/storiesSelectors';
import ValidatedInput from '../common/ValidatedInput';
import StoryEditFormButtonGroup from './StoryEditFormButtonGroup';

import {StyledStory, StyledEditForm} from './_styled';

interface StoryEditFormProps {
  story: ClientStory;
}

/**
 * If a story is in "editMode" this form is displayed (in the backlog)
 */
const StoryEditForm = ({story}: StoryEditFormProps) => {
  const {t} = useContext(L10nContext);
  const dispatch = useAppDispatch();

  const selectedStoryId = useAppSelector(getSelectedStoryId);
  const isWaiting = useAppSelector((state) => isThisStoryEditFormWaiting(state, story.id));
  const isSelected = selectedStoryId === story.id;

  const [storyTitle, setStoryTitle] = useState(story.title);
  const [storyDescr, setStoryDescr] = useState(story.description ?? undefined);

  const onDescriptionChange = (ev: ChangeEvent<HTMLTextAreaElement>) => {
    const val = ev.target.value;
    if (val.length <= STORY_DESCRIPTION_MAX_LENGTH) {
      setStoryDescr(val);
    }
  };

  const triggerChange = () => {
    if (storyTitle) {
      dispatch(changeStory(story.id, storyTitle, storyDescr ? storyDescr : ''));
    }
  };

  const triggerCancel = () => {
    dispatch(cancelEditStory(story.id));
  };

  return (
    <StyledStory
      $noShadow={true}
      className={isWaiting ? 'waiting-spinner' : ''}
      data-testid={isSelected ? 'storySelected' : 'story'}
    >
      <StyledEditForm className="pure-form" onSubmit={(e) => e.preventDefault()}>
        <fieldset className="pure-group">
          <ValidatedInput
            type="text"
            className="pure-input-1"
            fieldValue={storyTitle}
            setFieldValue={setStoryTitle}
            regexPattern={STORY_TITLE_REGEX}
            onEnter={triggerChange}
          />

          <textarea
            className="pure-input-1"
            placeholder={t('description')}
            value={storyDescr}
            onChange={onDescriptionChange}
          />
        </fieldset>

        <StoryEditFormButtonGroup t={t} onSave={triggerChange} onCancel={triggerCancel} />
      </StyledEditForm>
    </StyledStory>
  );
};

export default StoryEditForm;
