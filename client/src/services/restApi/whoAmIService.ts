import type {WhoAmIDto} from '@poinz/shared';

import checkStatusCode from './checkStatusCode';
import {getCookie} from '../cookie-utils';

export function getCurrentUser(): Promise<string | null> {
  return fetch(`/api/whoami`)
    .then(checkStatusCode)
    .then((response) => response.json() as Promise<WhoAmIDto>) // trusting the backend: the response body is not validated
    .then((json) => json.username)
    .then((uName) => {
      if (uName) {
        return uName;
      }
      const cookieUsername = getCookie('poinz_username');
      if (cookieUsername) {
        return decodeURIComponent(cookieUsername);
      }
      return null;
    });
}
