import {useCallback, useState, useEffect, useContext} from 'react';
import {useDrop} from 'react-dnd';
import type {Uuid} from '@poinz/shared';

import {useAppDispatch, useAppSelector} from '../../state/hooks';
import type {ClientStory} from '../../state/stories/storiesReducer';
import {trashStories, setSortOrder} from '../../state/actions/commandActions';
import {getActiveStories, getSelectedStoryId} from '../../state/stories/storiesSelectors';
import {L10nContext} from '../../services/l10n';
import {manualSorting} from '../common/storySortings';
import type {StorySorting} from '../common/storySortings';
import StoryEditForm from './StoryEditForm';
import Story from './Story';
import BacklogToolbar from './BacklogToolbar';
import {DRAG_ITEM_TYPES} from '../Room/Board';
import BacklogFileDropWrapper from './BacklogFileDropWrapper';
import useStorySortingAndFiltering from './useStorySortingAndFiltering';

import {StyledStories, StyledBacklogInfoText, StyledBacklogActive} from './_styled';

const useHighlightedStory = (
  selectedStoryId: Uuid | null | undefined,
  activeStories: ClientStory[]
) => {
  const [highlightedStoryId, setHighlightedStoryId] = useState(selectedStoryId);
  useEffect(() => {
    if (!highlightedStoryId || !activeStories.find((s) => s.id === highlightedStoryId)) {
      setHighlightedStoryId(selectedStoryId);
    }
  }, [selectedStoryId, activeStories]);

  return {highlightedStoryId, setHighlightedStoryId};
};

const useStoryDnD = (
  sortedStories: ClientStory[],
  setSortedStories: (stories: ClientStory[]) => void,
  setSorting: (sorting: StorySorting) => void,
  setSortOrder: (storyIds: Uuid[]) => void
) => {
  const dndFindStory = useCallback(
    (id: Uuid) => {
      const story = sortedStories.find((s) => s.id === id);
      return {
        story,
        index: story ? sortedStories.indexOf(story) : -1
      };
    },
    [sortedStories]
  );
  const dndMoveStory = useCallback(
    (id: Uuid, atIndex: number) => {
      const {story, index} = dndFindStory(id);
      if (!story) {
        return; // the story is always found, since only stories of the list can be dragged
      }
      const newlySortedStories = [...sortedStories];
      newlySortedStories.splice(index, 1);
      newlySortedStories.splice(atIndex, 0, story);
      setSorting(manualSorting);
      setSortedStories(newlySortedStories);
    },
    [dndFindStory, sortedStories, setSortedStories]
  );

  const dndDragEnd = useCallback(
    (id: Uuid, originalIndex: number, didDrop: boolean) => {
      if (!didDrop) {
        // cancelled drag (e.g. outside container drop) > move story back to its original place
        dndMoveStory(id, originalIndex);
      } else {
        const stillSameSortOrder = sortedStories.every((s, i) => s.sortOrder === i);
        if (!stillSameSortOrder) {
          setSortOrder(sortedStories.map((s) => s.id));
        }
      }
    },
    [sortedStories, setSortOrder]
  );

  // important, so that the user can drag stories to the end of the list (drop after last story)
  const [, drop] = useDrop(() => ({accept: DRAG_ITEM_TYPES.backlogStory}));

  return {dndFindStory, dndMoveStory, dndDragEnd, containerDropRef: drop};
};

/**
 * List of active stories. Accepts drops of csv files for importing stories. Provides means to filter and sort active stories.
 */
const BacklogActive = () => {
  const {t} = useContext(L10nContext);
  const dispatch = useAppDispatch();

  const activeStories = useAppSelector(getActiveStories);
  const selectedStoryId = useAppSelector(getSelectedStoryId);

  const {highlightedStoryId, setHighlightedStoryId} = useHighlightedStory(
    selectedStoryId,
    activeStories
  );

  const {filterQuery, setFilterQuery, sorting, setSorting, sortedStories, setSortedStories} =
    useStorySortingAndFiltering(activeStories);

  const handleSetSortOrder = useCallback(
    (storyIds: Uuid[]) => dispatch(setSortOrder(storyIds)),
    [dispatch]
  );

  const {dndFindStory, dndMoveStory, dndDragEnd, containerDropRef} = useStoryDnD(
    sortedStories,
    setSortedStories,
    setSorting,
    handleSetSortOrder
  );

  const onTrashAll = () => {
    dispatch(trashStories(sortedStories.map((story) => story.id)));
  };

  return (
    <StyledBacklogActive ref={containerDropRef}>
      <BacklogFileDropWrapper>
        <BacklogToolbar
          onTrashAll={onTrashAll}
          onSortingChanged={setSorting}
          sorting={sorting}
          onQueryChanged={setFilterQuery}
          filterQuery={filterQuery}
        />
        {activeStories.length > 0 && (
          <StyledStories data-testid="activeStories">
            {sortedStories.map((story) =>
              story.editMode ? (
                <StoryEditForm key={story.id} story={story} />
              ) : (
                <Story
                  key={story.id}
                  story={story}
                  isHighlighted={story.id === highlightedStoryId}
                  onStoryClicked={() => setHighlightedStoryId(story.id)}
                  dndDragEnd={dndDragEnd}
                  dndMoveStory={dndMoveStory}
                  dndFindStory={dndFindStory}
                />
              )
            )}
          </StyledStories>
        )}
        {activeStories.length < 1 && (
          <StyledBacklogInfoText>{t('noActiveStories')}</StyledBacklogInfoText>
        )}
      </BacklogFileDropWrapper>
    </StyledBacklogActive>
  );
};

export default BacklogActive;
