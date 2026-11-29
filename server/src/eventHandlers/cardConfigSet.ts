import type {EventHandler} from '../types.js';
/**
 * user did set custom cardConfig on room
 */
const cardConfigSetEventHandler: EventHandler<'cardConfigSet'> = (room, eventPayload) => ({
  ...room,
  cardConfig: eventPayload.cardConfig
});

export default cardConfigSetEventHandler;
