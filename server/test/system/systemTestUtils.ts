import http from 'http';
import type {AnyPoinzEvent, EventName, PoinzEvent} from '@poinz/shared';

export interface HttpGetResult {
  statusCode: number | undefined;
  body: string;
}

export interface HttpGetJsonResult<T> {
  statusCode: number | undefined;
  body: T;
}

/**
 * helper method to send HTTP GET requests to the backend under test.
 * parsed returned JSON body to object
 *
 * The caller specifies the expected type (see the DTOs in "@poinz/shared") of the response body. This is not validated here: the tests assert the content of the body.
 *
 * @param options
 */
export function httpGetJSON<T = unknown>(
  options: http.RequestOptions
): Promise<HttpGetJsonResult<T>> {
  return httpGet(options).then((result) => {
    return {
      ...result,
      body: (result.body ? JSON.parse(result.body) : '') as T
    };
  });
}

/**
 * helper method to send HTTP GET requests to the backend under test
 * @param options
 */
function httpGet(options: http.RequestOptions): Promise<HttpGetResult> {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let output = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => (output += chunk));
      res.on('end', () => {
        try {
          resolve({statusCode: res.statusCode, body: output});
        } catch (parseError) {
          reject(parseError);
        }
      });
    });

    req.on('error', reject);
    req.end();
  });
}

/**
 * Narrows the given event to the event with the given name (and fails if the event has another name).
 * Events that are received over the websocket are typed as a union of all events: use this to access the specific payload.
 *
 * @param event
 * @param name The expected name of the event
 */
export function expectEvent<N extends EventName>(
  event: AnyPoinzEvent | undefined,
  name: N
): PoinzEvent<N> {
  if (!event || event.name !== name) {
    throw new Error(`Expected event "${name}", but got: ${JSON.stringify(event)}`);
  }
  return event as PoinzEvent<N>;
}
