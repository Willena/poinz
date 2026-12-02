import JiraClient from 'jira-client';
import * as path from 'node:path';
import fs from 'node:fs';
import type {AnyPoinzEvent, ConsensusAchievedEventPayload} from '@poinz/shared';

import {PoinzBot, getStoryId} from '@poinz/bot-sdk';

const JIRA_BOT_USER_ID = '58089a08-cab8-4324-a173-83491d39734a';
const JIRA_BOT_USER_NAME = 'JiraBot';
const JIRA_KEY_PATTERN = /^([A-Za-z][A-Za-z0-9]+-\d+)\s+/;

const DEFAULT_JIRA_STORY_POINT_FIELD = 'customfield_10002';

interface JiraOptions {
  url: string;
  username?: string;
  password?: string;
  apiVersion?: string;
  strictSSL?: boolean;
  estimationField?: string;
}

interface JiraBotOptions {
  jira: JiraOptions;
  serverUrl: string;
  roomId: string;
}

/**
 * Structure of the (optional) configuration file "bot.config.json"
 */
interface JiraBotFileConfig {
  serverUrl?: string;
  roomId?: string;
  jira?: Partial<JiraOptions>;
}

/**
 * The parts of a Jira issue (as returned by the Jira REST api) that are used by this bot
 */
interface JiraIssue {
  key: string;
  fields: {
    summary: string;
    description?: string | null;
    // the estimation field is configurable (custom field), its value is only used if it is a number
    [field: string]: unknown;
  };
}

class JiraPoinzBot extends PoinzBot<JiraBotOptions> {
  jira: JiraClient;
  // estimates of imported Jira issues, by id of the "addStory" command. Applied as soon as the "storyAdded" event arrives.
  private readonly pendingEstimates = new Map<string, number>();

  constructor(serverUrl: string, roomId: string, jiraBotOptions: JiraBotOptions) {
    super(serverUrl, roomId, {
      username: JIRA_BOT_USER_NAME,
      joinAsSpectator: true,
      userId: JIRA_BOT_USER_ID,
      config: jiraBotOptions
    });

    const url = new URL(jiraBotOptions.jira.url);
    this.jira = new JiraClient({
      protocol: url.protocol.replace(':', ''),
      host: url.hostname,
      port: url.port,
      username: jiraBotOptions.jira.username,
      password: jiraBotOptions.jira.password,
      apiVersion: jiraBotOptions.jira.apiVersion,
      strictSSL: jiraBotOptions.jira.strictSSL
    });

    this.registerCommands();
  }

  private registerCommands(): void {
    this.registerCommand({
      name: 'loadIssue',
      aliases: ['li'],
      description: 'Load one or more Jira issues as stories',
      args: {
        issueIds: {type: 'string', variadic: true, required: true, description: 'Jira issue keys'}
      },
      handler: async ({args}) => {
        for (const issueId of args.issueIds) {
          const issue = (await this.jira.findIssue(issueId)) as JiraIssue;
          this.createTicketFromJiraIssue(issue);
        }
      }
    });

    this.registerCommand({
      name: 'loadJQL',
      aliases: ['lj'],
      description: 'Load all Jira issues matching a JQL query as stories',
      args: {jql: {type: 'text', required: true, description: 'The JQL query'}},
      handler: async ({args}) => {
        const results = await this.jira.searchJira(args.jql, {
          fields: ['summary', 'description', this.config.jira.estimationField as string]
        });
        for (const issue of results.issues as JiraIssue[]) {
          this.createTicketFromJiraIssue(issue);
        }
      }
    });
  }

  createTicketFromJiraIssue(issue: JiraIssue): void {
    console.log(`Jira issue`, issue);
    const jiraLink = `${this.config.jira.url}/browse/${issue.key}`;
    const commandId = this.sendCommand('addStory', {
      title: `${issue.key} - ${issue.fields.summary}`,
      description: `Jira Link: ${jiraLink}\n\n${issue.fields.summary}\n\n${issue.fields.description}`
    });

    const estimate = this.getJiraEstimate(issue);
    if (estimate !== null) {
      this.pendingEstimates.set(commandId, estimate);
    }
  }

  /**
   * @returns the estimate of the Jira issue (0 is a valid estimate), or null if the issue has no numeric estimate
   */
  private getJiraEstimate(issue: JiraIssue): number | null {
    const value = issue.fields[this.config.jira.estimationField as string];
    return typeof value === 'number' && Number.isFinite(value) ? value : null;
  }

  override async handleEvent(event: AnyPoinzEvent): Promise<void> {
    switch (event.name) {
      case 'storyAdded': {
        const estimate = event.correlationId
          ? this.pendingEstimates.get(event.correlationId)
          : undefined;
        if (estimate !== undefined) {
          this.pendingEstimates.delete(event.correlationId as string);
          console.log(
            `Setting imported Jira estimate ${estimate} on story ${event.payload.storyId}`
          );
          this.sendCommand('setStoryValue', {storyId: event.payload.storyId, value: estimate});
        }
        break;
      }
      case 'commandRejected':
        if (event.correlationId) {
          this.pendingEstimates.delete(event.correlationId);
        }
        break;
      case 'consensusAchieved':
        await this.onConsensusAchieved(event.payload);
        break;
      case 'newEstimationRoundStarted':
        await this.setJiraValue(event.payload.storyId, null);
        break;
    }
  }

  async setJiraValue(storyId: string, value: number | null): Promise<void> {
    const story = this.getRoomState().stories.find((s) => getStoryId(s) === storyId);
    // If the title looks like a Jira Key (e.g., PROJ-123)
    console.log(story);
    if (story && JIRA_KEY_PATTERN.test(story.title)) {
      const jiraKey = (story.title.match(JIRA_KEY_PATTERN) as RegExpMatchArray)[1];
      console.log(`Pushing estimate ${value} for ${story.title} back to JIRA id ${jiraKey}`);
      await this.jira.updateIssue(jiraKey, {
        fields: {
          [this.config.jira.estimationField as string]: value
        }
      });
      console.log(`JIRA ${jiraKey} updated successfully.`);
    }
  }

  async onConsensusAchieved(payload: ConsensusAchievedEventPayload): Promise<void> {
    console.log(`Estimation finished for story ${payload.value}`);
    return await this.setJiraValue(payload.storyId, payload.value);
  }
}

async function startBot(): Promise<void> {
  console.log('Initializing Poinz JiraBot...');

  const configPath =
    process.argv[0] ||
    process.env.CONFIG_FILE_PATH ||
    path.resolve(process.cwd(), 'bot.config.json');
  let fileConfig: JiraBotFileConfig = {};

  if (fs.existsSync(configPath)) {
    try {
      fileConfig = JSON.parse(fs.readFileSync(configPath, 'utf-8')) as JiraBotFileConfig;
      console.log('Loaded configuration from bot.config.json');
    } catch (e) {
      console.error('Failed to parse bot.config.json', e);
    }
  }

  const serverUrl = process.env.POINZ_SERVER_URL || fileConfig.serverUrl || 'http://localhost:3000';
  const roomId = process.env.POINZ_ROOM_ID || fileConfig.roomId || 'test';

  const jiraUrl = process.env.JIRA_URL || fileConfig.jira?.url;
  if (!jiraUrl) {
    throw new Error('The Jira url must be configured (env JIRA_URL or "jira.url" in config file)');
  }

  const jiraOptions: JiraBotOptions = {
    jira: {
      url: jiraUrl,
      username: process.env.JIRA_USERNAME || fileConfig.jira?.username,
      password: process.env.JIRA_PASSWORD || fileConfig.jira?.password,
      apiVersion: process.env.JIRA_API_VERSION || fileConfig.jira?.apiVersion || '2',
      strictSSL: process.env.JIRA_STRICT_SSL !== 'false' && fileConfig.jira?.strictSSL !== false,
      estimationField:
        process.env.JIRA_ESTIMATION_FIELD ||
        fileConfig.jira?.estimationField ||
        DEFAULT_JIRA_STORY_POINT_FIELD
    },
    serverUrl: serverUrl,
    roomId: roomId
  };

  console.log(`Starting JiraBot for room "${roomId}" on ${serverUrl}...`);

  const bot = new JiraPoinzBot(serverUrl, roomId, jiraOptions);
  await bot.connect();
}

startBot().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
