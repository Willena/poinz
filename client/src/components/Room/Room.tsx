import {useEffect} from 'react';
import {DndProvider} from 'react-dnd';
import {HTML5Backend} from 'react-dnd-html5-backend';

import Board from './Board';
import TopBar from '../TopBar/TopBar';
import RoomFooter from './RoomFooter';
import {StyledRoom} from './_styled';

/**
 * Is displayed as soon as the user joined a room.
 * contains the top-bar, the board and the (bottom right) version info
 */
interface RoomProps {
  roomId: string;
}

const Room = ({roomId}: RoomProps) => {
  useEffect(() => {
    document.title = 'Poinz - ' + roomId;
  }, [roomId]);

  return (
    <DndProvider backend={HTML5Backend}>
      <StyledRoom>
        <TopBar />
        <Board roomId={roomId} />
        <RoomFooter />
      </StyledRoom>
    </DndProvider>
  );
};

export default Room;
