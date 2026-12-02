import type {StoryAddedEventPayload} from '@poinz/shared';
import type {PoinzBot} from './bot.js';

export type ValueType = 'string' | 'number' | 'boolean';

/**
 * - `string`, `number`, `boolean`: one whitespace-separated token (use quotes to include whitespace in a string)
 * - `text`: the whole rest of the input, verbatim (quotes are kept). Must be the last argument.
 */
export type ArgType = ValueType | 'text';

export type DefaultValue = string | number | boolean;

/**
 * A positional argument. Arguments are matched in the order in which they are declared.
 */
export interface ArgSpec {
  type: ArgType;
  description?: string;
  /** Required arguments must not follow optional ones. Default: false */
  required?: boolean;
  /** Collects all remaining tokens into an array. Must be the last argument. Not allowed for type `text` */
  variadic?: boolean;
  default?: DefaultValue;
}

/**
 * A named option, passed as `--name value`, `--name=value`, or `-a value` (if an alias is declared).
 * Boolean options are flags: `--name`, `--no-name` or `--name=false`.
 */
export interface OptionSpec {
  type: ValueType;
  description?: string;
  /** A single letter, used as `-a` */
  alias?: string;
  required?: boolean;
  default?: DefaultValue;
}

export type ArgSpecs = Record<string, ArgSpec>;
export type OptionSpecs = Record<string, OptionSpec>;

type TypeOf<T extends ArgType> = T extends 'number'
  ? number
  : T extends 'boolean'
  ? boolean
  : string;

type Resolved<S extends ArgSpec | OptionSpec> = S extends {variadic: true}
  ? TypeOf<S['type']>[]
  : S extends {required: true} | {default: DefaultValue}
  ? TypeOf<S['type']>
  : TypeOf<S['type']> | undefined;

/**
 * The parsed values, derived from the declared specs
 */
export type ParsedValues<S extends Record<string, ArgSpec | OptionSpec>> = {
  [K in keyof S]: Resolved<S[K]>;
};

export interface CommandContext<
  A = Record<string, never>,
  O = Record<string, never>,
  C extends object = Record<string, unknown>
> {
  args: A;
  options: O;
  /** The command ticket (story) that triggered this command */
  story: StoryAddedEventPayload;
  bot: PoinzBot<C>;
}

/**
 * Return a string to display it as result in the story. Return nothing to have the story trashed and deleted.
 */
export type CommandResult = string | void;

export interface CommandDefinition<
  A extends ArgSpecs = Record<string, never>,
  O extends OptionSpecs = Record<string, never>,
  C extends object = Record<string, unknown>
> {
  /** Used as `/name` in the story title */
  name: string;
  /** Additional short names, available as declared (not namespaced) */
  aliases?: string[];
  /** If true, the command is only available as `<botName>.<name>`, not as `<name>` */
  namespacedOnly?: boolean;
  description?: string;
  args?: A;
  options?: O;
  handler: (
    ctx: CommandContext<ParsedValues<A>, ParsedValues<O>, C>
  ) => CommandResult | Promise<CommandResult>;
}
