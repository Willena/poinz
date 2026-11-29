import type {AppStatusDto} from '@poinz/shared';

import checkStatusCode from './checkStatusCode';

export function getAppStatus(
  roomLimit: number,
  roomOffset: number,
  onlyActiveRooms: boolean
): Promise<AppStatusDto> {
  return fetch(`/api/status?limit=${roomLimit}&offset=${roomOffset}&onlyActive=${onlyActiveRooms}`)
    .then(checkStatusCode)
    .then((response) => response.json() as Promise<AppStatusDto>); // trusting the backend: the response body is not validated
}
