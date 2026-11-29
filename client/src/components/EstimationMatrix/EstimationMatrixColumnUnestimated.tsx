import {useDrop} from 'react-dnd';
import type {Uuid} from '@poinz/shared';

import type {ClientStory} from '../../state/stories/storiesReducer';
import {StyledValueBadge} from '../common/_styled';
import {StyledEMColumn} from './_styled';
import EstimationMatrixStory from './EstimationMatrixStory';

interface EstimationMatrixColumnUnestimatedProps {
  stories: ClientStory[];
  columnWidth: number;
  onStoryDropped?: (storyId: Uuid, value: number) => void;
}

export const EstimationMatrixColumnUnestimated = ({
  stories,
  columnWidth,
  onStoryDropped
}: EstimationMatrixColumnUnestimatedProps) => {
  const [{isOver}, drop] = useDrop<unknown, unknown, {isOver: boolean}>(
    () => ({
      accept: '_NONE_', // at the moment, user cannot drag stories to first column. test if setStoryValue can be used to "clear" consensus
      collect: (monitor) => ({
        isOver: !!monitor.isOver()
      })
    }),
    [stories, onStoryDropped]
  );

  return (
    <StyledEMColumn ref={drop} $width={columnWidth} $isOver={isOver}>
      <div>
        <StyledValueBadge $cardColor={'transparent'} data-testid="cardValueBadge">
          <div>&nbsp;</div>
        </StyledValueBadge>
      </div>
      {stories.map((story) => (
        <EstimationMatrixStory color={'#ccc'} key={'em:story:' + story.id} story={story} />
      ))}
    </StyledEMColumn>
  );
};

export default EstimationMatrixColumnUnestimated;
