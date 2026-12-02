import type {StoryAddedEventPayload} from '@poinz/shared';
import type {PoinzBot} from './bot.js';
import {CommandArgumentError, parseInput} from './argParser.js';
import type {
  ArgSpec,
  ArgSpecs,
  CommandContext,
  CommandDefinition,
  CommandResult,
  OptionSpec,
  OptionSpecs
} from './commandTypes.js';

export interface RegisteredCommand {
  name: string;
  /** The name as it is shown to users: the namespaced name for commands that are only available namespaced */
  displayName: string;
  /** All names (besides the display name) under which the command can be invoked */
  otherNames: string[];
  aliases: string[];
  description?: string;
  args: ArgSpecs;
  options: OptionSpecs;
  handler: (
    ctx: CommandContext<unknown, unknown, object>
  ) => CommandResult | Promise<CommandResult>;
}

/**
 * The namespace of a bot is its (case-sensitive) name. Whitespace and slashes would break the parsing of command tickets.
 */
export function toNamespace(botName: string): string {
  return botName.trim().replace(/[\s/]+/g, '-');
}

/**
 * Holds the commands of a bot, parses the user input of a command ticket and dispatches it to the handler of the matching command.
 */
export class CommandRegistry {
  private readonly commands = new Map<string, RegisteredCommand>();
  private readonly lookup = new Map<string, RegisteredCommand>();
  readonly namespace: string;

  constructor(botName: string) {
    this.namespace = toNamespace(botName);
  }

  /**
   * Every command is available as `<name>` and as `<namespace>.<name>`. Aliases are available as declared.
   * With `namespacedOnly`, the command is only available as `<namespace>.<name>`.
   */
  register<A extends ArgSpecs, O extends OptionSpecs, C extends object>(
    definition: CommandDefinition<A, O, C>
  ): void {
    const namespacedName = `${this.namespace}.${definition.name}`;
    const aliases = definition.aliases ?? [];
    const names = definition.namespacedOnly
      ? [namespacedName]
      : [definition.name, namespacedName, ...aliases];
    const displayName = names[0];

    const command: RegisteredCommand = {
      name: definition.name,
      displayName,
      otherNames: names.slice(1),
      aliases,
      description: definition.description,
      args: definition.args ?? {},
      options: definition.options ?? {},
      // the context is created by the registry, with the bot that owns it
      handler: definition.handler as unknown as RegisteredCommand['handler']
    };

    validateDefinition(command);
    for (const name of names) {
      if (this.lookup.has(name)) {
        throw new Error(`Cannot register command "${command.name}": "${name}" is already taken`);
      }
    }

    this.commands.set(namespacedName, command);
    for (const name of names) {
      this.lookup.set(name, command);
    }
  }

  list(): RegisteredCommand[] {
    return [...this.commands.values()].sort((a, b) => a.displayName.localeCompare(b.displayName));
  }

  find(nameOrAlias: string): RegisteredCommand | undefined {
    return this.lookup.get(nameOrAlias);
  }

  /**
   * True if this registry is responsible for the given input (the title of a command ticket without the leading slash):
   * either it knows the command, or the input is addressed to the namespace of the bot.
   */
  handles(input: string): boolean {
    const name = firstToken(input);
    return this.lookup.has(name) || name.startsWith(`${this.namespace}.`);
  }

  /**
   * @param input The title of the command ticket without the leading slash, e.g. `loadIssue POINZ-1 POINZ-2`
   * @returns The result of the command handler
   * @throws CommandArgumentError if the command is unknown (in the namespace of this bot) or the arguments are invalid
   */
  async execute(
    input: string,
    story: StoryAddedEventPayload,
    bot: PoinzBot<object>
  ): Promise<CommandResult> {
    const trimmed = input.trim();
    const name = firstToken(trimmed);
    const command = this.find(name);
    if (!command) {
      throw new CommandArgumentError(
        `Unknown command "${name}". Use "/${this.namespace}.help" to list the available commands.`
      );
    }

    try {
      const {args, options} = parseInput(trimmed.slice(name.length), command.args, command.options);
      return await command.handler({args, options, story, bot});
    } catch (error) {
      if (error instanceof CommandArgumentError) {
        error.message = `${error.message}\n\nUsage: ${formatUsage(command)}`;
      }
      throw error;
    }
  }
}

function firstToken(input: string): string {
  return input.trim().split(/\s/, 1)[0];
}

function validateDefinition(command: RegisteredCommand): void {
  const fail = (message: string): never => {
    throw new Error(`Invalid command "${command.name}": ${message}`);
  };

  if (!/^[^\s/]+$/.test(command.name) || command.aliases.some((a) => !/^[^\s/]+$/.test(a))) {
    fail('names and aliases must not contain whitespace or slashes');
  }

  const args = Object.entries(command.args);
  args.forEach(([name, spec], index) => {
    const isLast = index === args.length - 1;
    if ((spec.variadic || spec.type === 'text') && !isLast) {
      fail(`argument "${name}" must be the last one`);
    }
    if (spec.type === 'text' && spec.variadic) {
      fail(`argument "${name}" of type text cannot be variadic`);
    }
    if (
      spec.required &&
      index > 0 &&
      !args[index - 1][1].required &&
      args[index - 1][1].default === undefined
    ) {
      fail(`required argument "${name}" must not follow an optional argument`);
    }
  });

  const aliases = new Set<string>();
  for (const [name, spec] of Object.entries(command.options)) {
    if (spec.alias) {
      if (!/^[A-Za-z]$/.test(spec.alias)) {
        fail(`alias of option "${name}" must be a single letter`);
      }
      if (aliases.has(spec.alias)) {
        fail(`option alias "${spec.alias}" is used more than once`);
      }
      aliases.add(spec.alias);
    }
  }
}

function formatArgUsage(name: string, spec: ArgSpec): string {
  const label = `${name}${spec.variadic ? '...' : ''}`;
  return spec.required ? `<${label}>` : `[${label}]`;
}

function formatOptionUsage(name: string, spec: OptionSpec): string {
  const flag = spec.alias ? `-${spec.alias}|--${name}` : `--${name}`;
  const usage = spec.type === 'boolean' ? flag : `${flag} <${spec.type}>`;
  return spec.required ? usage : `[${usage}]`;
}

export function formatUsage(command: RegisteredCommand): string {
  return [
    `/${command.displayName}`,
    ...Object.entries(command.options).map(([name, spec]) => formatOptionUsage(name, spec)),
    ...Object.entries(command.args).map(([name, spec]) => formatArgUsage(name, spec))
  ].join(' ');
}

function describeSpecs(specs: Record<string, ArgSpec | OptionSpec>, prefix: string): string[] {
  return Object.entries(specs).map(([name, spec]) => {
    const details = [
      spec.description,
      spec.default !== undefined ? `default: ${String(spec.default)}` : undefined
    ].filter(Boolean);
    return `  ${prefix}${name} (${spec.type})${details.length ? ` - ${details.join(', ')}` : ''}`;
  });
}

export function formatCommandHelp(command: RegisteredCommand): string {
  const lines = [formatUsage(command)];
  if (command.description) {
    lines.push('', command.description);
  }
  if (command.otherNames.length) {
    lines.push('', `Also available as: ${command.otherNames.map((n) => `/${n}`).join(', ')}`);
  }
  const argLines = describeSpecs(command.args, '');
  if (argLines.length) {
    lines.push('', 'Arguments:', ...argLines);
  }
  const optionLines = describeSpecs(command.options, '--');
  if (optionLines.length) {
    lines.push('', 'Options:', ...optionLines);
  }
  return lines.join('\n');
}

export function formatCommandList(commands: RegisteredCommand[]): string {
  return commands
    .map((c) => `${formatUsage(c)}${c.description ? `\n  ${c.description}` : ''}`)
    .join('\n\n');
}
