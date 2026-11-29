/**
 * Commands: messages sent from clients to the server over the websocket connection ("command" socket event).
 *
 * A command expresses the intent of a user. The server validates it (against these schemas and some preconditions), and
 * if it is accepted, produces one or more events (see events.ts) which are sent to all clients in the room.
 * If a command is not accepted, the server answers with a "commandRejected" event to the issuing client only.
 *
 * Except for "joinRoom", all commands can only be issued by users that already joined the room.
 */
import type {RoomId, Uuid, Username, Email} from './domain.js';

/**
 * The envelope that every command must adhere to.
 *
 * @template N The name of the command
 * @template P The payload of the command
 */
export interface CommandBase<
  N extends string = string,
  P extends object = Record<string, unknown>
> {
  /**
   * The id of the command. Chosen by the client. Is sent back as `correlationId` in all events that are produced by this command.
   *
   * @format uuid
   */
  id: Uuid;

  /**
   * The id of the user that sends the command. Must be set for all commands, except for "joinRoom" (if not set, the server generates a new userId when the user joins a room).
   *
   * @format uuid
   */
  userId?: Uuid;

  /**
   * The name of the command
   *
   * @minLength 1
   */
  name: N;

  /**
   * The id of the room the command is issued against. Whitespaces (and "%20") are replaced with dashes by the server before validation.
   *
   * @format roomId
   * @minLength 1
   */
  roomId: RoomId;

  /**
   * The payload of the command. Structure depends on the command name.
   */
  payload: P;
}

/**
 * Payload of the "addStory" command.
 *
 * A user adds a story to the estimation backlog of the room.
 *
 * Produces: "storyAdded". Also produces "storySelected" if the room has no active (non-trashed) stories yet.
 */
export interface AddStoryCommandPayload {
  /**
   * The title of the new story
   *
   * @minLength 1
   * @maxLength 1000
   */
  title: string;

  /**
   * An optional description of the new story
   *
   * @minLength 0
   * @maxLength 20000
   */
  description?: string;
}

/**
 * Payload of the "changeStory" command.
 *
 * A user changes the title and/or description of a story. Both properties must always be passed.
 * Precondition: the story must not be trashed.
 *
 * Produces: "storyChanged"
 */
export interface ChangeStoryCommandPayload {
  /**
   * The id of the story to change
   *
   * @format uuid
   */
  storyId: Uuid;

  /**
   * The new title of the story
   *
   * @minLength 1
   * @maxLength 1000
   */
  title: string;

  /**
   * The new description of the story
   *
   * @minLength 0
   * @maxLength 20000
   */
  description: string;
}

/**
 * Payload of the "clearStoryEstimate" command.
 *
 * A user clears his estimation value for a certain story.
 * Preconditions: users may only clear the estimation for the currently selected story, which must not be revealed yet. Users that are excluded from estimations cannot clear estimations.
 *
 * Produces: "storyEstimateCleared"
 */
export interface ClearStoryEstimateCommandPayload {
  /**
   * The id of the story (must be the currently selected story)
   *
   * @format uuid
   */
  storyId: Uuid;
}

/**
 * Payload of the "deleteStory" command.
 *
 * A user deletes a story. A story must be first marked as "trashed", before it can be deleted.
 * The story is completely removed from the room.
 *
 * Produces: "storyDeleted"
 */
export interface DeleteStoryCommandPayload {
  /**
   * The id of the story to delete
   *
   * @format uuid
   */
  storyId: Uuid;
}

/**
 * Payload of the "giveStoryEstimate" command.
 *
 * A user gives his estimation for a certain story.
 * Preconditions: users may only give estimations for the currently selected story, which must not be revealed yet. Users that are excluded from estimations cannot give estimations.
 * Users can optionally specify "confidence". If the value is above zero: I'm confident. If the value is below zero: I'm unsure. If not provided (or 0): default.
 *
 * Produces: "storyEstimateGiven". As soon as all users (that can estimate) estimated the story, also produces "revealed" (if the room has "autoReveal" enabled, which is the default) and, if all estimations are equal, also "consensusAchieved".
 */
export interface GiveStoryEstimateCommandPayload {
  /**
   * The id of the story (must be the currently selected story)
   *
   * @format uuid
   */
  storyId: Uuid;

  /**
   * The estimation value. Should be the value of one of the cards in the room's card configuration.
   */
  value: number;

  /**
   * The confidence of the user (optional). Above zero: confident. Below zero: unsure. Zero: default.
   */
  confidence?: number;
}

/**
 * Payload of the "importStories" command.
 *
 * A user wants to import multiple stories. The data is expected to be a base64 encoded "data url" containing either a csv file (e.g. a Jira export) or a json file (a Poinz room export).
 *
 * Produces: a "storyAdded" event for all successfully parsed stories (plus "consensusAchieved" / "storyTrashed" for stories that carry a consensus / are trashed) and "storySelected" if the room has no active story yet.
 * If no story could be parsed, "importFailed" is produced instead.
 */
export interface ImportStoriesCommandPayload {
  /**
   * The file content as base64 encoded data url, e.g. "data:text/csv;base64,U3VtbWFyeSxJc3N1ZSBrZXksSXNzdW...".
   * Supported mime types: text/csv, application/vnd.ms-excel, application/csv, text/x-csv, application/x-csv, text/comma-separated-values, text/x-comma-separated-values, application/json
   *
   * @format csvOrJsonDataUrl
   */
  data: string;
}

/**
 * Payload of the "joinRoom" command.
 *
 * A user joins a room. Two scenarios: either the room exists already or the room with the given id does not exist yet.
 * If the room does not exist yet, it is created. If the room is password-protected, either the correct password or a valid token (issued by a previous "tokenIssued" event) must be passed.
 * This is the only command that can omit the userId in the command envelope. In this case a new user id is generated. If a userId is passed and the user is already in the room (re-join), the existing user is reused.
 *
 * Produces: "roomCreated" (only for new rooms, restricted), "joinedRoom" (contains the room state), "tokenIssued" (only for password-protected rooms if no token was passed, restricted),
 * "usernameSet", "emailSet" (if an email is known), "avatarSet", "excludedFromEstimations" (if the user is already excluded in an existing room).
 * For new rooms also produces "storyAdded" (a sample story) and "storySelected".
 */
export interface JoinRoomCommandPayload {
  /**
   * The name of the user (3 to 80 characters). If the server is configured to run behind an authenticating proxy, this is overridden with the authenticated username.
   *
   * @format username
   */
  username: Username;

  /**
   * The email address of the user (used for Gravatar)
   *
   * @format email
   * @maxLength 254
   */
  email?: Email;

  /**
   * The avatar of the user. Defaults to 0 (the "anonymous" avatar) for new users.
   */
  avatar?: number;

  /**
   * The password of the room (for password-protected rooms). Either password or token must be given to join a password-protected room.
   *
   * @minLength 0
   */
  password?: string;

  /**
   * A JWT token that was issued by the server for this user in this room (via "tokenIssued" event). Can be used instead of the password to re-join (token expires after 1 hour).
   */
  token?: string;
}

/**
 * Payload of the "kick" command.
 *
 * A user removes a disconnected user from the room.
 * Preconditions: a user cannot kick himself. The user to kick must be in the room.
 *
 * Produces: "kicked"
 */
export interface KickCommandPayload {
  /**
   * The id of the user to remove from the room
   *
   * @format uuid
   */
  userId: Uuid;
}

/**
 * Payload of the "leaveRoom" command.
 *
 * A user wants to leave the room. Is also produced by the server itself (with connectionLost=true) when a user's socket disconnects.
 *
 * Produces: "leftRoom" or, if connectionLost is true, "connectionLost"
 */
export interface LeaveRoomCommandPayload {
  /**
   * If true, the user did not actively leave the room, but the connection was lost (e.g. browser closed). The user is then only marked as "disconnected" and stays in the room.
   */
  connectionLost?: boolean;
}

/**
 * Payload of the "newEstimationRound" command.
 *
 * A user starts a new estimation round for a certain story. Clears all estimations given by users for this story and resets any consensus that might have been achieved previously.
 * Precondition: can only be done for the currently selected story.
 *
 * Produces: "newEstimationRoundStarted"
 */
export interface NewEstimationRoundCommandPayload {
  /**
   * The id of the story (must be the currently selected story)
   *
   * @format uuid
   */
  storyId: Uuid;
}

/**
 * Payload of the "restoreStory" command.
 *
 * A user restores a story. A story must be first marked as "trashed", before it can be restored. The story will no longer be marked as "trashed".
 *
 * Produces: "storyRestored". Also produces "storySelected" if no story is currently selected in the room.
 */
export interface RestoreStoryCommandPayload {
  /**
   * The id of the (trashed) story to restore
   *
   * @format uuid
   */
  storyId: Uuid;
}

/**
 * Payload of the "reveal" command.
 *
 * A user manually reveals estimates for a certain story.
 * Preconditions: users may only reveal the currently selected story. If the story is already revealed, the command is rejected.
 *
 * Produces: "revealed". If all estimations of the story are the same, also produces "consensusAchieved".
 */
export interface RevealCommandPayload {
  /**
   * The id of the story (must be the currently selected story)
   *
   * @format uuid
   */
  storyId: Uuid;
}

/**
 * Payload of the "selectStory" command.
 *
 * A user selects a story (marks it as the "current" story to estimate). Precondition: the story must not be trashed.
 *
 * Produces: "storySelected"
 */
export interface SelectStoryCommandPayload {
  /**
   * The id of the story to select
   *
   * @format uuid
   */
  storyId: Uuid;
}

/**
 * Payload of the "setAvatar" command.
 *
 * A user sets his avatar. Identified with a number, starting with 0.
 * Only the client knows which and how many avatars exist and also which number maps to which avatar. Currently, 0 is the "anonymous" avatar and used by default.
 *
 * Produces: "avatarSet"
 */
export interface SetAvatarCommandPayload {
  /**
   * The number of the avatar
   */
  avatar: number;
}

/**
 * Payload of the "setCardConfig" command.
 *
 * A user sets a custom card configuration on the room. If an empty array is passed, the default card configuration is set.
 *
 * Produces: "cardConfigSet"
 */
export interface SetCardConfigCommandPayload {
  /**
   * The new card configuration. Each card must have a unique value (format "cardConfig").
   * If empty, the default card configuration is used.
   *
   * @minItems 0
   * @format cardConfig
   */
  cardConfig: SetCardConfigItem[];
}

/**
 * One card in the "setCardConfig" command. In contrast to {@link CardConfigItem}, the value can be passed as string (the server parses it into a number).
 */
export interface SetCardConfigItem {
  /**
   * The estimation value of the card. Either a number, or a string that can be parsed to a number (format "parseableNumber").
   *
   * @format parseableNumber
   */
  value: number | string;

  /**
   * The text displayed on the card
   */
  label: string;

  /**
   * The color of the card (css color value)
   */
  color: string;
}

/**
 * Payload of the "setEmail" command.
 *
 * A user sets his email address (used for Gravatar image fetching, see https://en.gravatar.com/).
 * The schema does not require "email" and documents that an empty value resets the email. Note however, that the handler hashes the email: only a string (also an empty one) works. If the property is omitted, the command is rejected.
 *
 * Produces: "emailSet"
 */
export interface SetEmailCommandPayload {
  /**
   * The new email address. An empty string removes the email.
   *
   * @format email
   * @maxLength 254
   */
  email?: Email;
}

/**
 * Payload of the "setPassword" command.
 *
 * A user sets (or re-sets) a password for this room. If the password is undefined or empty, the password protection is removed.
 * Currently this can be done without specifying the old password.
 * Note: all currently valid JWT tokens will still be valid even after the password is edited (tokens expire after 60 minutes).
 *
 * Produces: "passwordSet", or "passwordCleared" if the password is empty/undefined
 */
export interface SetPasswordCommandPayload {
  /**
   * The new password of the room. Empty or omitted: removes the password protection.
   *
   * @minLength 0
   */
  password?: string;
}

/**
 * Payload of the "setRoomConfig" command.
 *
 * Sets multiple config properties on the room at once: autoReveal (by default "on"), withConfidence (by default "off") and issueTrackingUrl.
 * The room's config is always replaced as a whole: properties that are not passed (or falsy) are reset (autoReveal=false, withConfidence=false, issueTrackingUrl=undefined). Thus, clients should always pass all three properties.
 * The server does not validate the types of these properties.
 *
 * Produces: "roomConfigSet"
 */
export interface SetRoomConfigCommandPayload {
  /**
   * If true, the room automatically reveals the current story as soon as all users estimated.
   */
  autoReveal?: boolean | null;

  /**
   * If true, users can specify their estimation "confidence".
   */
  withConfidence?: boolean | null;

  /**
   * If such a URL is set, imported stories will have a link to the issue, e.g. on Jira. The placeholder {ISSUE} in the url is replaced with the respective issue key.
   * Example: https://jira.mycompany.com/browse/{ISSUE}
   */
  issueTrackingUrl?: string | null;
}

/**
 * Payload of the "setSortOrder" command.
 *
 * A user re-orders the backlog manually. This sets the new sortOrder of all active stories in the room. Trashed stories are not affected (sortOrder = undefined).
 * Precondition: the list must contain the ids of all active (untrashed) stories in the room, and only those.
 *
 * Produces: "sortOrderSet"
 */
export interface SetSortOrderCommandPayload {
  /**
   * The ids of all active (non-trashed) stories of the room, in the new order
   */
  sortOrder: Uuid[];
}

/**
 * Payload of the "setStoryValue" command.
 *
 * A user manually sets the value for a story. This command is used in the story estimation matrix and can be used for all stories, at any given time.
 *
 * Produces: "storyValueSet"
 */
export interface SetStoryValueCommandPayload {
  /**
   * The id of the story
   *
   * @format uuid
   */
  storyId: Uuid;

  /**
   * The value to set on the story (stored as the story's consensus)
   */
  value: number;
}

/**
 * Payload of the "setUsername" command.
 *
 * A user sets his username. If the server is configured to run behind an authenticating proxy, only the authenticated username is accepted (other values are silently ignored, no event is produced).
 *
 * Produces: "usernameSet"
 */
export interface SetUsernameCommandPayload {
  /**
   * The new name of the user (3 to 80 characters)
   *
   * @format username
   */
  username: Username;
}

/**
 * Payload of the "settleEstimation" command.
 *
 * A user manually "settles" on a value for a story (hopefully after a discussion with everybody in the room). This saves the team the time to start a new round where everybody has to estimate the same value.
 * Compared to "setStoryValue", this can only be used for the currently selected story, after it was revealed.
 *
 * Produces: "consensusAchieved" (with settled=true)
 */
export interface SettleEstimationCommandPayload {
  /**
   * The id of the story (must be the currently selected story, and must be revealed)
   *
   * @format uuid
   */
  storyId: Uuid;

  /**
   * The value to settle on
   */
  value: number;
}

/**
 * Payload of the "toggleExclude" command.
 *
 * Marks a user as "Spectator" (excluded from estimations), or includes him again. Users that are excluded cannot estimate stories.
 * Every user can exclude every other user, thus the userId is passed in the payload.
 *
 * Produces: "excludedFromEstimations" if the user was not excluded, "includedInEstimations" if the user was already excluded.
 */
export interface ToggleExcludeCommandPayload {
  /**
   * The id of the user to toggle
   *
   * @format uuid
   */
  userId: Uuid;
}

/**
 * Payload of the "trashStory" command.
 *
 * A user "trashes" a story (marks it as trashed, the story stays in the room).
 *
 * Produces: "storyTrashed". If the trashed story is the selected story of the room, also produces "storySelected" (with the next active story, or without storyId if there is none).
 */
export interface TrashStoryCommandPayload {
  /**
   * The id of the story to trash
   *
   * @format uuid
   */
  storyId: Uuid;
}

/**
 * Maps the name of every command to the type of its payload.
 */
export interface CommandPayloadMap {
  addStory: AddStoryCommandPayload;
  changeStory: ChangeStoryCommandPayload;
  clearStoryEstimate: ClearStoryEstimateCommandPayload;
  deleteStory: DeleteStoryCommandPayload;
  giveStoryEstimate: GiveStoryEstimateCommandPayload;
  importStories: ImportStoriesCommandPayload;
  joinRoom: JoinRoomCommandPayload;
  kick: KickCommandPayload;
  leaveRoom: LeaveRoomCommandPayload;
  newEstimationRound: NewEstimationRoundCommandPayload;
  restoreStory: RestoreStoryCommandPayload;
  reveal: RevealCommandPayload;
  selectStory: SelectStoryCommandPayload;
  setAvatar: SetAvatarCommandPayload;
  setCardConfig: SetCardConfigCommandPayload;
  setEmail: SetEmailCommandPayload;
  setPassword: SetPasswordCommandPayload;
  setRoomConfig: SetRoomConfigCommandPayload;
  setSortOrder: SetSortOrderCommandPayload;
  setStoryValue: SetStoryValueCommandPayload;
  setUsername: SetUsernameCommandPayload;
  settleEstimation: SettleEstimationCommandPayload;
  toggleExclude: ToggleExcludeCommandPayload;
  trashStory: TrashStoryCommandPayload;
}

/**
 * The names of all commands
 */
export type CommandName = keyof CommandPayloadMap;

/**
 * A command with the given name (and the matching payload)
 *
 * @template N The name of the command
 */
export type Command<N extends CommandName> = CommandBase<N, CommandPayloadMap[N]>;

export type AddStoryCommand = Command<'addStory'>;
export type ChangeStoryCommand = Command<'changeStory'>;
export type ClearStoryEstimateCommand = Command<'clearStoryEstimate'>;
export type DeleteStoryCommand = Command<'deleteStory'>;
export type GiveStoryEstimateCommand = Command<'giveStoryEstimate'>;
export type ImportStoriesCommand = Command<'importStories'>;
export type JoinRoomCommand = Command<'joinRoom'>;
export type KickCommand = Command<'kick'>;
export type LeaveRoomCommand = Command<'leaveRoom'>;
export type NewEstimationRoundCommand = Command<'newEstimationRound'>;
export type RestoreStoryCommand = Command<'restoreStory'>;
export type RevealCommand = Command<'reveal'>;
export type SelectStoryCommand = Command<'selectStory'>;
export type SetAvatarCommand = Command<'setAvatar'>;
export type SetCardConfigCommand = Command<'setCardConfig'>;
export type SetEmailCommand = Command<'setEmail'>;
export type SetPasswordCommand = Command<'setPassword'>;
export type SetRoomConfigCommand = Command<'setRoomConfig'>;
export type SetSortOrderCommand = Command<'setSortOrder'>;
export type SetStoryValueCommand = Command<'setStoryValue'>;
export type SetUsernameCommand = Command<'setUsername'>;
export type SettleEstimationCommand = Command<'settleEstimation'>;
export type ToggleExcludeCommand = Command<'toggleExclude'>;
export type TrashStoryCommand = Command<'trashStory'>;

/**
 * Any command: discriminated union on the `name` property
 */
export type AnyCommand = {[N in CommandName]: Command<N>}[CommandName];
