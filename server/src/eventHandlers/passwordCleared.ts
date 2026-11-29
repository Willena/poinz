import type {EventHandler} from '../types.js';
/**
 * user removed password protection from room
 */
const passwordClearedEventHandler: EventHandler<'passwordCleared'> = (room) => {
  const modifiedRoom = {
    ...room
  };

  delete modifiedRoom.password;

  return modifiedRoom;
};

export default passwordClearedEventHandler;
