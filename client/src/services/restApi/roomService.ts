import type {RoomExportDto, RoomStateDto} from '@poinz/shared';

import checkStatusCode from './checkStatusCode';

const buildHeaderObject = (userToken: string | undefined): Record<string, string> =>
  userToken ? {Authorization: `Bearer ${userToken}`} : {};

/**
 * Get the full room data from the Poinz backend.
 * besides users, stories and estimations also includes room configuration, card Config, currently selected card, etc.
 */
export function getRoom(roomId: string, userToken?: string): Promise<RoomStateDto> {
  return fetch('/api/room/' + roomId, {
    headers: buildHeaderObject(userToken)
  })
    .then(checkStatusCode)
    .then((response) => response.json() as Promise<RoomStateDto>); // trusting the backend: the response body is not validated
}

/**
 * Get a room object from the Poinz backend for export.
 * Contains stories, and their estimations
 */
export function getRoomExport(roomId: string, userToken?: string): Promise<RoomExportDto> {
  return fetch('/api/export/room/' + roomId, {
    headers: buildHeaderObject(userToken)
  })
    .then(checkStatusCode)
    .then((response) => response.json() as Promise<RoomExportDto>); // trusting the backend: the response body is not validated
}
