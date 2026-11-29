import type {EventHandler} from '../types.js';
/**
 * The server issued a new JWT token. this does not modify the room in any way.
 */
const tokenIssuedEventHandler: EventHandler<'tokenIssued'> = (room) => ({...room});

export default tokenIssuedEventHandler;
