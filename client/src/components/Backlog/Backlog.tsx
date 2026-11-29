import {useState, useEffect} from 'react';
import {useDrag} from 'react-dnd';
import {getEmptyImage} from 'react-dnd-html5-backend';

import {useAppDispatch, useAppSelector} from '../../state/hooks';
import {getActiveStories, getTrashedStories} from '../../state/stories/storiesSelectors';
import {getBacklogWidth, isBacklogShown} from '../../state/ui/uiSelectors';
import {setBacklogWidth} from '../../state/actions/uiStateActions';
import BacklogActive from './BacklogActive';
import BacklogTrash from './BacklogTrash';
import StoryAddForm from './StoryAddForm';
import BacklogModeButtons from './BacklogModeButtons';
import {DEFAULT_BACKLOG_WIDTH} from '../dimensions';
import {DRAG_ITEM_TYPES} from '../Room/Board';

import {StyledBacklog, StyledBacklogWidthDragHandle} from './_styled';

/**
 * The backlog contains two display modes:  active and trash
 * if backlog is active, a form to add new stories and list of all (non-trashed) stories in the room is display
 * if trash is active, only a list of "trashed" stories is displayed
 *
 */
const Backlog = () => {
  const dispatch = useAppDispatch();

  const backlogShown = useAppSelector(isBacklogShown);
  const backlogWidth = useAppSelector(getBacklogWidth);
  const trashedStoriesCount = useAppSelector((state) => getTrashedStories(state).length);
  const activeStoriesCount = useAppSelector((state) => getActiveStories(state).length);

  const [showTrash, setShowTrash] = useState(false);

  const handleSetBacklogWidth = (width: number) => dispatch(setBacklogWidth(width));

  // There is no corresponding drop / useDrop.
  // We just need the dragging functionality, and set the new width of the backlog on "end(...)"
  const [, drag, preview] = useDrag(
    () => ({
      type: DRAG_ITEM_TYPES.backlogWidthHandle,
      end: (_item, monitor) => {
        const offset = monitor.getSourceClientOffset();
        if (offset) {
          handleSetBacklogWidth(Math.max(DEFAULT_BACKLOG_WIDTH, offset.x + 1));
        }
      }
    }),
    [handleSetBacklogWidth]
  );

  useEffect(() => {
    // make the default drag invisible. See Board.js for the "<BacklogWidthDragLayer />" which we display during drag
    preview(getEmptyImage(), {captureDraggingState: true});
  }, []);

  return (
    <StyledBacklog $shown={backlogShown} data-testid="backlog" $width={backlogWidth}>
      <StyledBacklogWidthDragHandle ref={drag}>
        <div />
        <div />
        <div />
      </StyledBacklogWidthDragHandle>

      <BacklogModeButtons
        onShowBacklog={() => setShowTrash(false)}
        onShowTrash={() => setShowTrash(true)}
        trashShown={showTrash}
        trashedStoriesCount={trashedStoriesCount}
        activeStoriesCount={activeStoriesCount}
      />

      {showTrash && <BacklogTrash />}
      {!showTrash && <StoryAddForm />}
      {!showTrash && <BacklogActive />}
    </StyledBacklog>
  );
};

export default Backlog;
