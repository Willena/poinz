export {};

declare global {
  namespace Express {
    interface Request {
      /** Name of the user, if authenticated by a proxy in front of Poinz (taken from a request header). Set by a middleware in server.ts */
      authenticatedUser?: string;
    }
  }
}
