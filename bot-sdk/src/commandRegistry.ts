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
  aliases: string[];
  description?: string;
  args: ArgSpecs;
  options: OptionSpecs;
  handler: (
    ctx: CommandContext<unknown, unknown, object>
  ) => CommandResult | Promise<CommandResult>;
}

/**
 * Holds the commands of a bot, parses the user input of a command ticket and dispatches it to the handler of the matching command.
 */
export class CommandRegistry {
  private readonly commands = new Map<string, RegisteredCommand>();
  private readonly lookup = new Map<string, RegisteredCommand>();

  register<A extends ArgSpecs, O extends OptionSpecs, C extends object>(
    definition: CommandDefinition<A, O, C>
  ): void {
    const command: RegisteredCommand = {
      name: definition.name,
      aliases: definition.aliases ?? [],
      description: definition.description,
      args: definition.args ?? {},
      options: definition.options ?? {},
      // the context is created by the registry, with the bot that owns it
      handler: definition.handler as unknown as RegisteredCommand['handler']
    };

    validateDefinition(command);
    for (const name of [command.name, ...command.aliases]) {
      if (this.lookup.has(name)) {
        throw new Error(`Cannot register command "${command.name}": "${name}" is already taken`);
      }
    }

    this.commands.set(command.name, command);
    for (const name of [command.name, ...command.aliases]) {
      this.lookup.set(name, command);
    }
  }

  list(): RegisteredCommand[] {
    return [...this.commands.values()].sort((a, b) => a.name.localeCompare(b.name));
  }

  find(nameOrAlias: string): RegisteredCommand | undefined {
    return this.lookup.get(nameOrAlias);
  }

  /**
   * @param input The title of the command ticket without the leading slash, e.g. `loadIssue POINZ-1 POINZ-2`
   * @returns The result of the command handler
   * @throws CommandArgumentError if the command is unknown or the arguments are invalid
   */
  async execute(
    input: string,
    story: StoryAddedEventPayload,
    bot: PoinzBot<object>
  ): Promise<CommandResult> {
    const trimmed = input.trim();
    const name = trimmed.split(/\s/, 1)[0];
    const command = this.find(name);
    if (!command) {
      throw new CommandArgumentError(
        name
          ? `Unknown command "${name}". Use "/help" to list the available commands.`
          : 'No command given. Use "/help" to list the available commands.'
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
    `/${command.name}`,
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
  if (command.aliases.length) {
    lines.push('', `Aliases: ${command.aliases.map((a) => `/${a}`).join(', ')}`);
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
