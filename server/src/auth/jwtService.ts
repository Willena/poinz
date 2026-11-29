import jwt from 'jsonwebtoken';
import type {JwtPayload} from 'jsonwebtoken';

import generateSafeRandomHexString from './generateSafeRandomHexString.js';

const ISSUER = 'POINZ';

/*
 * Generate a new secret on server startup.
 * If the Poinz server is restarted, all users in password-protected rooms need to re-enter the room password, which is acceptable.
 */
const jwtSecret = generateSafeRandomHexString();

/**
 * generate a new JWT for the given user in the given room
 * @param userId
 * @param roomId
 */
export function issueJwt(userId: string, roomId: string): string {
  return jwt.sign(
    {
      exp: getExpInMinutesFromNow(60),
      sub: userId,
      aud: roomId,
      iss: ISSUER
    },
    jwtSecret
  );
}

const getExpInMinutesFromNow = (minutes: number): number =>
  Math.floor(Date.now() / 1000) + 60 * minutes;

/**
 * Verifies given JWT.
 * - must be encrypted with our secret key
 * - issuer must match
 * - roomId must match
 *
 * @param token
 * @param roomId
 * @return The token payload if JWT is valid. undefined otherwise.
 */
export function verifyJwt(token: string, roomId: string): JwtPayload | undefined {
  try {
    const payload = jwt.verify(token, jwtSecret, {
      audience: roomId, // will check if "aud" in payload matches roomId
      issuer: ISSUER
    });
    // we only issue tokens with an object payload (see issueJwt). jsonwebtoken types allow a plain string payload as well.
    return typeof payload === 'string' ? undefined : payload;
  } catch {
    return undefined;
  }
}
