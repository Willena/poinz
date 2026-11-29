import type {ClientConfigDto} from '@poinz/shared';

import checkStatusCode from './checkStatusCode';

export function getClientConfig(): Promise<ClientConfigDto> {
  return fetch('/api/config')
    .then(checkStatusCode)
    .then((response) => response.json() as Promise<ClientConfigDto>); // trusting the backend: the response body is not validated
}
