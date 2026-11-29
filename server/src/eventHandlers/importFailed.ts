import type {EventHandler} from '../types.js';
/**
 * a stories import (csv) failed. Does not modify room in any way,
 */
const importFailedEventHandler: EventHandler<'importFailed'> = (room) => ({...room});

export default importFailedEventHandler;
