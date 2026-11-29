import {useDrop} from 'react-dnd';
import type {CardConfigItem, Uuid} from '@poinz/shared';

import type {ClientStory} from '../../state/stories/storiesReducer';
import ValueBadge from '../common/ValueBadge';
import {DRAG_ITEM_TYPES} from '../Room/Board';
import EstimationMatrixStory from './EstimationMatrixStory';
import type {MatrixStoryDragItem} from './EstimationMatrixStory';

import {StyledEMColumn} from './_styled';

interface EstimationMatrixColumnProps {
  stories: ClientStory[];
  columnWidth: number;
  cc: CardConfigItem;
  onStoryDropped?: (storyId: Uuid, value: number) => void;
}

export const EstimationMatrixColumn = ({
  stories,
  columnWidth,
  cc,
  onStoryDropped
}: EstimationMatrixColumnProps) => {
  const [{isOver}, drop] = useDrop<MatrixStoryDragItem, unknown, {isOver: boolean}>(
    () => ({
      accept: onStoryDropped ? DRAG_ITEM_TYPES.matrixStory : '_NONE_',
      drop: (item) => {
        if (onStoryDropped && item.consensus !== cc.value) {
          // if item.consensus and cc.value is the same - story was dropped on original/current column
          // only invoke onStoryDropped if current consensus is not equal to target column (cc.value)
          onStoryDropped(item.id, cc.value);
        }
      },
      collect: (monitor) => ({
        isOver: !!monitor.isOver()
      })
    }),
    [stories, cc, onStoryDropped]
  );

  return (
    <StyledEMColumn ref={drop} $width={columnWidth} $isOver={isOver}>
      <div>
        <ValueBadge cardValue={cc.value} />
      </div>
      {stories.map((story) => (
        <EstimationMatrixStory color={cc.color} key={'em:story:' + story.id} story={story} />
      ))}
    </StyledEMColumn>
  );
};

export default EstimationMatrixColumn;
