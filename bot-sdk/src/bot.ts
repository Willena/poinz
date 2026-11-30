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
import {CommandArgumentError} from './argParser.js';
import {CommandRegistry, formatCommandHelp, formatCommandList} from './commandRegistry.js';
import type {ArgSpecs, CommandDefinition, OptionSpecs} from './commandTypes.js';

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
  private readonly commands = new CommandRegistry();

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

    this.registerBuiltInCommands();
  }

  /**
   * Registers a command that can be triggered by adding a story with the title `/name arguments...`.
   * The arguments are parsed according to the declaration and passed to the handler.
   *
   * @example
   * bot.registerCommand({
   *   name: 'loadIssue',
   *   aliases: ['li'],
   *   args: {issueIds: {type: 'string', variadic: true, required: true}},
   *   options: {limit: {type: 'number', alias: 'l', default: 10}},
   *   handler: async ({args, options}) => { ... }
   * });
   */
  registerCommand<
    const A extends ArgSpecs = Record<string, never>,
    const O extends OptionSpecs = Record<string, never>
  >(definition: CommandDefinition<A, O, C>): void {
    this.commands.register(definition);
  }

  private registerBuiltInCommands(): void {
    this.registerCommand({
      name: 'ping',
      description: 'Check whether the bot is alive',
      handler: () => 'Pong!'
    });

    this.registerCommand({
      name: 'help',
      aliases: ['h'],
      description: 'List the available commands, or show the details of one command',
      args: {command: {type: 'string', description: 'Name of a command'}},
      handler: ({args}) => {
        if (!args.command) {
          return formatCommandList(this.commands.list());
        }
        const name = args.command.replace(/^\//, '');
        const command = this.commands.find(name);
        if (!command) {
          throw new CommandArgumentError(`Unknown command "${name}"`);
        }
        return formatCommandHelp(command);
      }
    });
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
        this.checkCommandTicket(event.payload).catch(console.error);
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
    if (!story.title.trim().startsWith('/')) {
      return;
    }

    const command = story.title.trim().slice(1);
    console.log(`Received command ${command} for story ${story.storyId}`);
    this.sendCommand('changeStory', {
      storyId: story.storyId,
      title: `bot(processing): /${command}`,
      description: ''
    });

    let result: string | void;
    try {
      result = await this.commands.execute(command, story, this as PoinzBot<object>);
    } catch (error) {
      const isUserError = error instanceof CommandArgumentError;
      if (!isUserError) {
        console.error(`Command ${command} failed`, error);
      }
      this.sendCommand('changeStory', {
        storyId: story.storyId,
        title: `bot(error): /${command}`,
        description: error instanceof Error ? error.message : String(error)
      });
      return;
    }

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

  /**
   * Override to handle events that were received from the server
   */
  async handleEvent(_event: AnyPoinzEvent): Promise<void> {}
}
