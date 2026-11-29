import {useDrag} from 'react-dnd';
import type {Uuid} from '@poinz/shared';

import type {ClientStory} from '../../state/stories/storiesReducer';
import {DRAG_ITEM_TYPES} from '../Room/Board';
import {StyledEMStory} from './_styled';

/**
 * The item that is dragged from one column of the matrix to another
 */
export interface MatrixStoryDragItem {
  id: Uuid;
  consensus: number | null | undefined;
}

interface EstimationMatrixStoryProps {
  color: string;
  story: ClientStory;
}

const EstimationMatrixStory = ({color, story}: EstimationMatrixStoryProps) => {
  const [{isDragging}, drag] = useDrag<MatrixStoryDragItem, unknown, {isDragging: boolean}>(
    () => ({
      type: DRAG_ITEM_TYPES.matrixStory,
      item: {id: story.id, consensus: story.consensus},
      collect: (monitor) => ({
        isDragging: !!monitor.isDragging()
      })
    }),
    [story] // if anything changes in the story (especially the consensus), don't use cached values
  );

  return (
    <StyledEMStory ref={drag} $color={color} $isDragging={isDragging}>
      <h4>{story.title}</h4>
    </StyledEMStory>
  );
};

export default EstimationMatrixStory;
