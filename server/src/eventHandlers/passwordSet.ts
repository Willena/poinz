import type {EventHandler, PasswordSetInternalPayload} from '../types.js';
/**
 * user did set new password for room
 */
const passwordSetEventHandler: EventHandler<'passwordSet'> = (room, eventPayload) => {
  // cast: the shared (client facing) payload of "passwordSet" is empty. The command handler sets the hashed password on it, see setPassword.ts
  const {password} = eventPayload as PasswordSetInternalPayload;
  return {
    ...room,
    password: {
      hash: password.hash,
      salt: password.salt
    }
  };
};

export default passwordSetEventHandler;
