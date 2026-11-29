/**
 * DTOs of the REST api (server/src/restApi). The REST api is rather small: most of the communication is done via websocket (see commands.ts and events.ts).
 *
 * Routes (all below "/api"):
 * - GET  /api/whoami -> {@link WhoAmIDto}
 * - GET  /api/config -> {@link ClientConfigDto}
 * - GET  /api/status?limit&offset&onlyActive -> {@link AppStatusDto}
 * - POST /api/errorlog  body: {@link ErrorLogRequestBody} -> 200
 * - GET  /api/room/:roomId -> {@link RoomStateDto}  (or 403/404 {@link ErrorMessageDto})
 * - GET  /api/export/room/:roomId -> {@link RoomExportDto}  (or 403/404 {@link ErrorMessageDto})
 *
 * The two routes with a :roomId path parameter require, for password-protected rooms, the header "Authorization: Bearer <token>".
 * The token is a JWT that the server issued with a "tokenIssued" event. It must belong to a user that is in the room.
 */
import type {RoomId, RoomState, Timestamp, Uuid} from './domain.js';

/**
 * Response of "GET /api/config"
 */
export interface ClientConfigDto {
  /**
   * Links in story descriptions that match one of these patterns are opened in a side panel of the client instead of a new browser tab.
   * A pattern is matched against the whole url (case-insensitive), "*" is a wildcard. E.g. "https://jira.example.com/browse/*". Empty if not configured.
   */
  sidePanelLinkPatterns: string[];
}

/**
 * Response of "GET /api/whoami"
 */
export interface WhoAmIDto {
  /**
   * The name of the user, if the user was authenticated by a proxy in front of Poinz (the name is taken from a request header). Otherwise null.
   */
  username: string | null;
}

/**
 * Query parameters of "GET /api/status". (all optional. In the query string, all values are strings.)
 */
export interface AppStatusQuery {
  /**
   * Maximum number of rooms to return (pagination).
   *
   * @default 5000
   */
  limit?: number;

  /**
   * Number of rooms to skip (pagination). Note: the server only evaluates this parameter if `limit` is also given.
   *
   * @default 0
   */
  offset?: number;

  /**
   * If "true", only active rooms (rooms with at least one connected user) are returned. Every other value is treated as false.
   *
   * @default false
   */
  onlyActive?: boolean;
}

/**
 * Status of one room, as contained in {@link AppStatusDto}. Does not contain any room data.
 */
export interface RoomStatusDto {
  /**
   * Number of stories in the room
   */
  storyCount: number;

  /**
   * Number of users in the room
   */
  userCount: number;

  /**
   * Number of users in the room that are disconnected
   */
  userCountDisconnected: number;

  /**
   * Point in time of the last activity in the room
   */
  lastActivity: Timestamp;

  /**
   * True if the room is marked for deletion
   */
  markedForDeletion: boolean;

  /**
   * Point in time when the room was created
   */
  created: Timestamp;
}

/**
 * Response of "GET /api/status": the status of the Poinz backend.
 */
export interface AppStatusDto {
  /**
   * The (paginated) rooms
   */
  rooms: RoomStatusDto[];

  /**
   * The number of rooms in `rooms`
   */
  roomCount: number;

  /**
   * Information about the rooms store that is used by the backend (e.g. "InMemoryRoomsStore" or "PersistentRoomsStore on mongodb")
   */
  storeInfo: string;

  /**
   * The total number of rooms in the store (regardless of pagination)
   */
  totalRoomCount: number;

  /**
   * Uptime of the backend in seconds
   */
  uptime: number;
}

/**
 * Request body of "POST /api/errorlog": the client reports an (unexpected) error, which is logged by the server.
 * The server responds with status 200 and ignores (does not log) bodies that do not match this structure. The body must contain exactly these two properties.
 */
export interface ErrorLogRequestBody {
  /**
   * The type of the error
   */
  type: string;

  /**
   * The error message. Only the first 600 characters are logged.
   */
  error: string;
}

/**
 * Response of "GET /api/room/:roomId": the client-safe state of the room. Contains the same information as the "joinedRoom" event. Used by clients to re-synchronize their state with the backend.
 */
export type RoomStateDto = RoomState;

/**
 * An estimation of one user in a {@link StoryExportDto}
 */
export interface EstimationExportDto {
  /**
   * The name of the user that estimated. If the user is no longer in the room, this is the id of the user.
   */
  username: string;

  /**
   * The id of the user. Only set if the user is still in the room.
   *
   * @format uuid
   */
  userId?: Uuid;

  /**
   * The estimated value
   */
  value: number;

  /**
   * The confidence of the user (only if the user specified a confidence)
   */
  confidence?: number;
}

/**
 * A story in a {@link RoomExportDto}
 */
export interface StoryExportDto {
  /**
   * The title of the story
   */
  title: string;

  /**
   * The description of the story
   */
  description?: string | null;

  /**
   * The estimations given for the story
   */
  estimations: EstimationExportDto[];

  /**
   * Only present (and true) if the story is trashed
   */
  trashed?: true;

  /**
   * Only present if the story has a (truthy) consensus value
   */
  consensus?: number;

  /**
   * Only present if the story has a key (stories imported from an external tool)
   */
  key?: string;
}

/**
 * Response of "GET /api/export/room/:roomId": a room with a limited set of properties, for export (room as file download).
 * The json export can later be imported again with the "importStories" command.
 */
export interface RoomExportDto {
  /**
   * The id of the room
   *
   * @format roomId
   */
  roomId: RoomId;

  /**
   * Point in time of the export
   */
  exportedAt: Timestamp;

  /**
   * All stories of the room, including trashed ones
   */
  stories: StoryExportDto[];
}

/**
 * Error response of the REST api. Status 403 (message "Forbidden"; missing/invalid token for a password-protected room) or 404 (message "room not found").
 */
export interface ErrorMessageDto {
  /**
   * Describes the error
   */
  message: string;
}
