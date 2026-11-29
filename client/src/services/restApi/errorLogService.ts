import type {ErrorLogRequestBody} from '@poinz/shared';

import checkStatusCode from './checkStatusCode';

export function reportError(type: string, error: string): Promise<string> {
  const body: ErrorLogRequestBody = {type, error};
  return fetch('/api/errorlog', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(body)
  })
    .then(checkStatusCode)
    .then((response) => response.text());
}
