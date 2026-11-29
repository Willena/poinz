import crypto from 'crypto';
import type {RoomPassword} from '@poinz/shared';

import generateSafeRandomHexString from './generateSafeRandomHexString.js';

/**
 * Checks whether the given cleartext password generates the same hash as the one that is provided.
 *
 * @param cleartextPassword
 * @param hash The hash to compare against
 * @param key The key with which the given hash was generated
 * @return Returns true, if the given cleartextPassword generates the same hash. false otherwise.
 */
export function checkRoomPassword(cleartextPassword: string, hash: string, key: string): boolean {
  const hashed = crypto.createHmac('sha512', key);
  const recreatedHash = hashed.update(cleartextPassword).digest('hex');
  return recreatedHash === hash;
}

/**
 *
 * @param cleartextPassword
 */
export function hashRoomPassword(cleartextPassword: string): RoomPassword {
  const key = generateSafeRandomHexString();
  const hashed = crypto.createHmac('sha512', key);
  const hash = hashed.update(cleartextPassword).digest('hex');
  return {salt: key, hash};
}
