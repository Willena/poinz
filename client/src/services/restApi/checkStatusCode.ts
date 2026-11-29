export interface ResponseError extends Error {
  response: Response;
}

export default function checkStatusCode(response: Response): Response {
  if (response.status >= 200 && response.status < 300) {
    return response;
  } else {
    const error: ResponseError = Object.assign(new Error(response.statusText), {response});
    throw error;
  }
}
