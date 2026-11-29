import {Fragment, useContext} from 'react';
import type {MouseEvent} from 'react';
import {useDrag, useDrop} from 'react-dnd';
import type {Uuid} from '@poinz/shared';

import {useAppDispatch, useAppSelector} from '../../state/hooks';
import type {ClientStory} from '../../state/stories/storiesReducer';
import {L10nContext} from '../../services/l10n';
import {getSelectedStoryId, hasStoryConsensus} from '../../state/stories/storiesSelectors';
import {isThisStoryEstimated} from '../../state/estimations/estimationsSelectors';
import {editStory} from '../../state/actions/uiStateActions';
import {selectStory, trashStory} from '../../state/actions/commandActions';
import {isThisStoryWaiting} from '../../state/commandTracking/commandTrackingSelectors';
import ValueBadge from '../common/ValueBadge';
import UndecidedBadge from '../common/UndecidedBadge';
import StoryDescription from '../common/StoryDescription';
import {DRAG_ITEM_TYPES} from '../Room/Board';

import {
  StyledStoryToolbar,
  StyledStory,
  StyledHighlightButtonWrapper,
  StyledStoryAttributes
} from './_styled';
import {StyledStoryTitle} from '../_styled';

/**
 * The item that is dragged while re-ordering stories in the backlog
 */
interface BacklogStoryDragItem {
  id: Uuid;
  originalIndex: number;
}

interface StoryProps {
  story: ClientStory;
  isHighlighted: boolean;
  onStoryClicked: () => void;
  dndDragEnd: (id: Uuid, originalIndex: number, didDrop: boolean) => void;
  dndMoveStory: (id: Uuid, atIndex: number) => void;
  dndFindStory: (id: Uuid) => {story: ClientStory | undefined; index: number};
}

/**
 * One story in the (active) backlog.
 */
const Story = ({
  story,
  isHighlighted,
  onStoryClicked,
  dndDragEnd,
  dndMoveStory,
  dndFindStory
}: StoryProps) => {
  const {t, format} = useContext(L10nContext);
  const dispatch = useAppDispatch();

  const selectedStoryId = useAppSelector(getSelectedStoryId);
  const isWaiting = useAppSelector((state) => isThisStoryWaiting(state, story.id));
  const isStoryEstimated = useAppSelector((state) => isThisStoryEstimated(state, story.id));

  const isSelected = selectedStoryId === story.id;
  const hasConsensus = hasStoryConsensus(story);

  const originalIndex = dndFindStory(story.id).index;
  const [{isDragging}, drag] = useDrag<BacklogStoryDragItem, unknown, {isDragging: boolean}>(
    () => ({
      type: DRAG_ITEM_TYPES.backlogStory,
      item: () => ({id: story.id, originalIndex}),
      collect: (monitor) => ({
        isDragging: monitor.isDragging()
      }),
      end: (item, monitor) => {
        dndDragEnd(item.id, item.originalIndex, monitor.didDrop());
      }
    }),
    [story.id, originalIndex, dndMoveStory]
  );
  const [, drop] = useDrop<BacklogStoryDragItem>(
    () => ({
      accept: DRAG_ITEM_TYPES.backlogStory,
      hover({id: draggedId}) {
        if (draggedId !== story.id) {
          const {index} = dndFindStory(story.id);
          dndMoveStory(draggedId, index);
        }
      }
    }),
    [dndFindStory, dndMoveStory]
  );

  const triggerSelect = () => {
    dispatch(selectStory(story.id));
  };

  const triggerEdit = (e: MouseEvent) => {
    e.stopPropagation(); // make sure to stop bubbling up. we do not want to trigger story select
    dispatch(editStory(story.id));
  };

  const triggerTrash = (e: MouseEvent) => {
    e.stopPropagation(); // make sure to stop bubbling up. we do not want to trigger story select
    dispatch(trashStory(story.id));
  };

  return (
    <StyledStory
      ref={(node) => drag(drop(node))}
      id={'story.' + story.id}
      data-testid={isSelected ? 'storySelected' : 'story'}
      onClick={onStoryClicked}
      $selected={isSelected}
      $highlighted={isHighlighted}
      className={isWaiting ? 'waiting-spinner' : ''}
      $isDragging={isDragging}
    >
      <StyledStoryToolbar>
        <i
          className="icon-pencil story-edit"
          onClick={triggerEdit}
          data-testid="editStoryButton"
          title={t('edit')}
        />
        <i
          className="icon-trash story-trash"
          onClick={triggerTrash}
          data-testid="trashStoryButton"
          title={t('trash')}
        />
      </StyledStoryToolbar>

      <StyledStoryTitle>
        <div>{story.title}</div>
        {hasConsensus && <ValueBadge cardValue={story.consensus} />}
        {!hasConsensus && isStoryEstimated && story.revealed && <UndecidedBadge />}
      </StyledStoryTitle>

      {
        // only display story text and creation date for highlighted story. Improves overall readability / usability (see #24)
        isHighlighted && (
          <Fragment>
            <StoryDescription
              storyId={story.id}
              text={story.description ?? undefined}
              showMarkdownToggle={false}
              scroll={false}
              textExpandThreshold={100}
            />
            <StyledHighlightButtonWrapper>
              <StyledStoryAttributes>
                <span>{format.formatDateTime(story.createdAt)}</span>
              </StyledStoryAttributes>

              {
                // if not the currently selected story, display "Estimate" Button
                !isSelected && (
                  <button
                    type="button"
                    className="pure-button pure-button-primary"
                    data-testid="selectButton"
                    onClick={triggerSelect}
                    title={t('estimateStoryHint')}
                  >
                    {t('estimateStory')} <i className="icon-right-hand button-icon-right"></i>
                  </button>
                )
              }
            </StyledHighlightButtonWrapper>
          </Fragment>
        )
      }
    </StyledStory>
  );
};

export default Story;
