/**
 * Domain model of Poinz: the "room" aggregate and its parts.
 *
 * Mirrors the persisted structure that is validated by the server's room schema (server/src/roomSchema.js).
 * In that schema, a property typed `['string', 'undefined', 'null']` is optional and nullable (`?: string | null`).
 */

/**
 * A user- or story-id. Either an (old) lowercase UUIDv4 or a (new) 21 character nanoid (alphabet: a-z 0-9 _ -).
 *
 * @format uuid
 */
export type Uuid = string;

/**
 * The id of a room. Characters allowed: a-z 0-9 _ - (no uppercase letters, no whitespace).
 *
 * @format roomId
 * @minLength 1
 */
export type RoomId = string;

/**
 * The name of a user. Between 3 and 80 characters.
 *
 * @format username
 */
export type Username = string;

/**
 * A valid email address. Maximum 254 characters.
 *
 * @format email
 * @maxLength 254
 */
export type Email = string;

/**
 * Unix timestamp in milliseconds (as returned by `Date.now()`).
 */
export type Timestamp = number;

/**
 * Estimation values of one story: maps the id of a user to the value he/she estimated.
 * The value is one of the `value`s of the room's card configuration.
 */
export type Estimations = Record<string, number>;

/**
 * Estimation confidences of one story: maps the id of a user to the confidence he/she specified when estimating.
 * Above zero means "I'm confident", below zero means "I'm unsure". Users that did not specify a confidence (or 0) have no entry.
 */
export type EstimationsConfidence = Record<string, number>;

/**
 * One card (i.e. one possible estimation value) in the card configuration of a room.
 */
export interface CardConfigItem {
  /**
   * The text displayed on the card
   */
  label: string;

  /**
   * The numeric estimation value that is sent when a user selects this card.
   * Must be unique within one card configuration.
   */
  value: number;

  /**
   * The color of the card (css color value, e.g. "#bdbfbf")
   */
  color: string;
}

/**
 * The card configuration of a room: the ordered list of cards a user can choose from.
 * If a room does not define a custom card configuration, the server's default configuration is used.
 */
export type CardConfig = CardConfigItem[];

/**
 * A story in the backlog of a room, as persisted in the room and as sent to clients.
 */
export interface Story {
  /**
   * The id of the story
   *
   * @format uuid
   */
  id: Uuid;

  /**
   * The title of the story
   *
   * @minLength 1
   * @maxLength 1000
   */
  title: string;

  /**
   * An optional (longer) description of the story
   *
   * @minLength 0
   * @maxLength 20000
   */
  description?: string | null;

  /**
   * Optional key of the story in an external tool (e.g. a Jira issue key). Set when importing stories from a csv file that contains such a column.
   * Immutable: the "changeStory" command cannot modify it.
   *
   * @minLength 0
   * @maxLength 100
   */
  key?: string | null;

  /**
   * The estimations given by the users in the room. Always present for stories that are created by the server (empty object if nobody estimated yet).
   */
  estimations: Estimations;

  /**
   * Confidence values given by users along with their estimation. Only present if at least one user specified a confidence.
   */
  estimationsConfidence?: EstimationsConfidence;

  /**
   * Point in time when the story was created
   */
  createdAt: Timestamp;

  /**
   * The value everybody agreed on (or that was manually set). Not set as long as no consensus was achieved.
   */
  consensus?: number | null;

  /**
   * True if the story is marked as "trashed". Trashed stories stay in the room and can be restored or finally deleted.
   */
  trashed?: boolean;

  /**
   * True if the estimations of this story were revealed to all users
   */
  revealed?: boolean;

  /**
   * Position of the story in the manually sorted backlog. Only set for active (non-trashed) stories after the backlog was re-ordered.
   */
  sortOrder?: number | null;
}

/**
 * A user in a room.
 */
export interface User {
  /**
   * The id of the user
   *
   * @format uuid
   */
  id: Uuid;

  /**
   * The name of the user (3 to 80 characters)
   *
   * @format username
   */
  username: Username;

  /**
   * The email address of the user. Used to fetch a Gravatar image.
   *
   * @format email
   * @maxLength 254
   */
  email?: Email | null;

  /**
   * MD5 hash of the user's email address (hex encoded). Used to fetch a Gravatar image.
   */
  emailHash?: string | null;

  /**
   * The avatar of the user. Identified with a number, starting with 0 ("anonymous" avatar, the default).
   * Only the client knows which number maps to which avatar.
   */
  avatar: number;

  /**
   * True if the user's connection was lost (e.g. browser tab was closed). Users that are disconnected do not take part in estimations.
   */
  disconnected?: boolean;

  /**
   * True if the user is excluded from estimations (i.e. is a "spectator")
   */
  excluded?: boolean;
}

/**
 * The hashed password of a password-protected room.
 * This is persisted on the room, but is never sent to clients.
 */
export interface RoomPassword {
  /**
   * Hash of the room password
   */
  hash: string;

  /**
   * Salt that was used for hashing
   */
  salt: string;
}

/**
 * A room, the central aggregate of Poinz. This is the structure that is persisted in the rooms store.
 * Clients never receive this object directly (it contains the room password): see {@link RoomState}.
 */
export interface Room {
  /**
   * The id of the room
   *
   * @format roomId
   * @minLength 1
   */
  id: RoomId;

  /**
   * The id of the currently selected story (the story that is currently estimated)
   *
   * @format uuid
   */
  selectedStory?: Uuid | null;

  /**
   * Custom card configuration of the room. Not set if the room uses the default card configuration.
   */
  cardConfig?: CardConfig | null;

  /**
   * All stories in the room (including trashed stories)
   */
  stories: Story[];

  /**
   * All users that are currently in the room (including disconnected users)
   */
  users: User[];

  /**
   * Point in time when the room was created
   */
  created: Timestamp;

  /**
   * Point in time of the last command that modified the room. Set by the server whenever the room is stored.
   */
  lastActivity: Timestamp;

  /**
   * If true, the current story is revealed automatically as soon as all users that can estimate did estimate. Default for new rooms: true.
   */
  autoReveal?: boolean;

  /**
   * If true, users can specify their confidence when estimating. Default for new rooms: false.
   */
  withConfidence?: boolean;

  /**
   * Pattern of the issue tracking url, e.g. "https://jira.mycompany.com/browse/{ISSUE}". The placeholder {ISSUE} is replaced with the key of an imported story.
   */
  issueTrackingUrl?: string | null;

  /**
   * Set (and reset) whenever the room is stored. Rooms that were not active for a longer time are marked for deletion by the housekeeping.
   */
  markedForDeletion: boolean;

  /**
   * Hashed password. Only present if the room is password-protected.
   */
  password?: RoomPassword;
}

/**
 * A room that does not yet exist. The command processor creates such a placeholder for commands that are allowed to create rooms ("joinRoom").
 * It exists only in memory while a command is processed and is never persisted.
 */
export interface PristineRoom {
  /**
   * The id of the room that is about to be created
   *
   * @format roomId
   * @minLength 1
   */
  id: RoomId;

  /**
   * Always true. Marks the room as "not yet created".
   */
  pristine: true;
}

/**
 * The client-safe state of a room: the information a client needs to (re-)synchronize with the backend.
 * Contains the same information as the "joinedRoom" event (but no password and no internal timestamps).
 * Returned by "GET /api/room/:roomId".
 */
export interface RoomState {
  /**
   * The id of the room
   *
   * @format roomId
   * @minLength 1
   */
  id: RoomId;

  /**
   * See {@link Room.autoReveal}
   */
  autoReveal: boolean;

  /**
   * See {@link Room.withConfidence}
   */
  withConfidence: boolean;

  /**
   * See {@link Room.issueTrackingUrl}
   */
  issueTrackingUrl?: string | null;

  /**
   * The id of the currently selected story
   *
   * @format uuid
   */
  selectedStory?: Uuid | null;

  /**
   * All stories in the room (including trashed stories)
   */
  stories: Story[];

  /**
   * All users in the room
   */
  users: User[];

  /**
   * True if the room is protected by a password
   */
  passwordProtected: boolean;

  /**
   * The card configuration of the room. If the room has no custom configuration, this is the server's default configuration.
   */
  cardConfig: CardConfig;
}
