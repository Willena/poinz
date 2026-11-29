import getLogger from './getLogger.js';

const LOGGER = getLogger('socketRegistry');

/**
 * The userId and roomId a socket is mapped to
 */
export interface SocketMapping {
  userId: string;
  roomId: string;
}

export interface SocketRegistry {
  registerSocketMapping(socketId: string, userId: string, roomId: string): void;
  removeSocketMapping(socketId: string): void;
  removeAllMatchingSocketMappings(userId: string, roomId: string): string[];
  isLastSocketForUserId(userId: string): boolean;
  getMapping(socketId: string): SocketMapping | undefined;
}

/**
 *
 * The socketRegistry maps socketIds to userId & RoomId
 *
 * socketId -> [userId,RoomId]
 *
 *
 * we need do keep the mapping of a socket to userId and roomId
 * so that we can remove users from rooms if the socket disconnects.
 *
 *
 */
export default function socketRegistryFactory(): SocketRegistry {
  const registry: Record<string, SocketMapping> = {};

  return {
    registerSocketMapping,
    removeSocketMapping,
    removeAllMatchingSocketMappings,
    isLastSocketForUserId,
    getMapping
  };

  function getMapping(socketId: string): SocketMapping | undefined {
    return registry[socketId];
  }

  function registerSocketMapping(socketId: string, userId: string, roomId: string): void {
    LOGGER.debug(`Registering socket ${socketId} : userId=${userId} and roomId=${roomId}`);

    const oldMapping = getMapping(socketId);
    if (oldMapping) {
      LOGGER.warn(
        `Overriding old mapping for socket ${socketId}. (was userId=${oldMapping.userId} and roomId=${oldMapping.roomId}). Now userId=${userId} and roomId=${roomId}`
      );
    }

    registry[socketId] = {
      userId,
      roomId
    };
  }

  function removeSocketMapping(socketId: string): void {
    const mapping = getMapping(socketId);
    if (!mapping) {
      return;
    }

    LOGGER.debug(
      `Removing mapping: socket ${socketId} -> [user ${mapping.userId}, room ${mapping.roomId}]`
    );

    delete registry[socketId];
  }

  /**
   * will remove all mappings that match given userId and roomId
   *
   * @param userId
   * @param roomId
   * @return Array of removed socketIds
   */
  function removeAllMatchingSocketMappings(userId: string, roomId: string): string[] {
    LOGGER.debug(`Removing all mappings for  user ${userId}, room ${roomId}`);
    const matchingSocketEntries = Object.entries(registry).filter(
      (entry) => entry[1].userId === userId && entry[1].roomId === roomId
    );

    matchingSocketEntries.forEach((entry) => removeSocketMapping(entry[0]));

    return matchingSocketEntries.map((e) => e[0]);
  }

  function isLastSocketForUserId(userId: string): boolean {
    const socketsOfThatUser = Object.entries(registry).filter(
      (entry) => entry[1].userId === userId
    );
    return socketsOfThatUser.length === 1;
  }
}
