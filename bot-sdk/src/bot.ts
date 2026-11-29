import {io, Socket} from 'socket.io-client';
import {v4 as uuidv4} from 'uuid';
import type {
  AnyCommand,
  ClientToServerEvents,
  Command,
  CommandName,
  CommandPayloadMap,
  JoinedRoomEventPayload,
  JoinedRoomUser,
  PoinzEvent,
  AnyPoinzEvent,
  ServerToClientEvents,
  Story,
  StoryAddedEventPayload
} from '@poinz/shared';

export interface PoinzBotOptions<C extends object = Record<string, unknown>> {
  userId?: string;
  username?: string;
  joinAsSpectator?: boolean;
  config?: C;
}

/**
 * A story in the local room state of the bot.
 * Stories that are part of the "joinedRoom" event are identified by `id` (see {@link Story}),
 * stories that were added later by "storyAdded" events are kept as they were sent: identified by `storyId`.
 */
export type BotStory = Story | StoryAddedEventPayload;

/**
 * The room state as the bot tracks it: starts with the payload of the "joinedRoom" event, then stories are added / removed.
 */
export type BotRoomState = Omit<JoinedRoomEventPayload, 'stories'> & {stories: BotStory[]};

export const getStoryId = (story: BotStory): string => ('id' in story ? story.id : story.storyId);

type PoinzSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export class PoinzBot<C extends object = Record<string, unknown>> {
  serverUrl: string;
  roomId: string;
  userId: string | undefined;
  user: JoinedRoomUser | null;
  username: string;
  joinAsSpectator: boolean;
  socket: PoinzSocket | null;
  roomState: BotRoomState | null;
  config: C;
  lastEventTime: Date | null;

  constructor(serverUrl: string, roomId: string, options: PoinzBotOptions<C> = {}) {
    this.serverUrl = serverUrl;
    this.roomId = roomId;
    this.userId = options.userId;
    this.user = null;
    this.username = options.username || 'PoinzBot';
    this.joinAsSpectator = !!options.joinAsSpectator;
    this.socket = null;
    this.roomState = null;
    this.config = options.config || ({} as C);
    this.lastEventTime = null;
  }

  async connect(): Promise<JoinedRoomEventPayload> {
    const socket: PoinzSocket = io(this.serverUrl);
    this.socket = socket;

    return new Promise((resolve) => {
      socket.on('connect', () => {
        console.log(`Joining room at ${this.serverUrl} with id ${this.roomId} as ${this.username}`);
        this.sendCommand('joinRoom', {username: this.username});
      });

      socket.on('event', (event) => {
        console.log(`Received event`, event);
        this.baseHandleEvent(event);

        if (event.name === 'joinedRoom') {
          console.log(`Joined room ${this.roomId}; User user id is ${this.userId}`);
          resolve(event.payload);
        }
      });
    });
  }

  sendCommand<N extends CommandName>(name: N, payload: CommandPayloadMap[N]): void {
    if (!this.socket) {
      throw new Error('Cannot send command: not connected. Call connect() first.');
    }

    const command: Command<N> = {
      id: uuidv4(),
      name,
      roomId: this.roomId,
      userId: this.userId,
      payload
    };
    // Command<N> for a generic N is not assignable to the union AnyCommand, although it is for every concrete N
    this.socket.emit('command', command as AnyCommand);
  }

  baseHandleEvent(event: AnyPoinzEvent): void {
    this.lastEventTime = new Date();
    switch (event.name) {
      case 'kicked':
        console.warn(`Kicked from room, no more event will be processed`, event);
        return;
      case 'commandRejected':
        console.error(`Command rejected`, event);
        return;
      case 'joinedRoom':
        this.userId = event.userId;
        this.user = event.payload.users.find((u) => u.id === this.userId) ?? null;
        console.log(`Current user is`, this.user);
        this.roomState = event.payload;
        if (this.joinAsSpectator && this.user && !this.user.excluded) {
          this.sendCommand('toggleExclude', {userId: this.userId});
        }
        // this.ensureConfigTicket();
        break;
      case 'storyAdded':
        this.getRoomState().stories.push(event.payload);
        this.checkCommandTicket(event.payload);
        break;
      case 'storyDeleted':
        this.getRoomState().stories = this.getRoomState().stories.filter(
          (s) => getStoryId(s) !== event.payload.storyId
        );
        break;
    }

    this.handleEvent(event).catch(console.error);
  }

  /**
   * The room state is available as soon as the "joinedRoom" event was received
   */
  protected getRoomState(): BotRoomState {
    if (!this.roomState) {
      throw new Error('Room state is not yet available: "joinedRoom" event was not yet received.');
    }
    return this.roomState;
  }

  // ensureConfigTicket() {
  //   const CONFIG_TITLE = 'bot:config';
  //   const configTicket = this.roomState.stories.find(s => s.title === CONFIG_TITLE);
  //   if (!configTicket) {
  //     this.sendCommand('addStory', { title: CONFIG_TITLE, description: '{}' });
  //   } else {
  //     this.configTicketId = configTicket.storyId;
  //     try { this.config = JSON.parse(configTicket.description); } catch (e) {}
  //   }
  // }

  async checkCommandTicket(story: PoinzEvent<'storyAdded'>['payload']): Promise<void> {
    if (story.title.trim().startsWith('/')) {
      const command = story.title.trim().slice(1);
      this.sendCommand('changeStory', {
        storyId: story.storyId,
        title: `bot(processing): /${command}`,
        description: ''
      });

      const result = await this.onCommand(command, story);

      if (result) {
        this.sendCommand('changeStory', {
          storyId: story.storyId,
          title: `bot(result): ${command}`,
          description: result
        });
      } else {
        this.sendCommand('trashStory', {storyId: story.storyId});
        this.sendCommand('deleteStory', {storyId: story.storyId});
      }
    }
  }

  async onCommand(command: string, story: StoryAddedEventPayload): Promise<string | void> {
    console.log(`Received command ${command} for story ${story.storyId}`);
    if (command === 'ping') {
      return 'Pong!';
    }

    return await this.handleCommand(command, story);
  }

  /**
   * Override to handle "command tickets": stories whose title starts with a slash.
   * Return a string to display it as result in the story. Return nothing to have the story trashed and deleted.
   */
  async handleCommand(_command: string, _story: StoryAddedEventPayload): Promise<string | void> {}

  /**
   * Override to handle events that were received from the server
   */
  async handleEvent(_event: AnyPoinzEvent): Promise<void> {}
}
