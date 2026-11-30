import type {ArgSpec, ArgSpecs, OptionSpec, OptionSpecs, ValueType} from './commandTypes.js';

/**
 * Thrown if the user input does not match the declaration of a command. The message is meant to be shown to the user.
 */
export class CommandArgumentError extends Error {}

interface Token {
  value: string;
  /** true if (part of) the token was quoted: it can then never be interpreted as an option */
  quoted: boolean;
  /** offset of the first character in the input */
  start: number;
}

const QUOTE_CHARS = `"'`;

type RawValue = string | number | boolean;

/**
 * Splits the input on whitespace. Supports "double quotes", 'single quotes' and backslash escapes (outside of single quotes).
 */
export function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < input.length) {
    if (/\s/.test(input[i])) {
      i++;
      continue;
    }

    const token: Token = {value: '', quoted: false, start: i};
    while (i < input.length && !/\s/.test(input[i])) {
      const char = input[i];
      if (QUOTE_CHARS.includes(char)) {
        token.quoted = true;
        i++;
        while (i < input.length && input[i] !== char) {
          if (char === '"' && input[i] === '\\' && i + 1 < input.length) {
            i++;
          }
          token.value += input[i++];
        }
        if (i >= input.length) {
          throw new CommandArgumentError(`Unterminated quote (${char}) in input`);
        }
        i++; // closing quote
      } else if (char === '\\' && i + 1 < input.length) {
        token.value += input[i + 1];
        i += 2;
      } else {
        token.value += char;
        i++;
      }
    }
    tokens.push(token);
  }

  return tokens;
}

export interface ParsedInput {
  args: Record<string, unknown>;
  options: Record<string, unknown>;
}

/**
 * Parses the input (everything after the command name) according to the given declarations.
 */
export function parseInput(
  input: string,
  argSpecs: ArgSpecs,
  optionSpecs: OptionSpecs
): ParsedInput {
  const tokens = tokenize(input);
  const argEntries = Object.entries(argSpecs);
  const optionEntries = Object.entries(optionSpecs);

  const args: Record<string, unknown> = {};
  const options: Record<string, unknown> = {};
  let argIndex = 0;
  let optionsEnded = false;

  const findLongOption = (name: string) => optionEntries.find(([key]) => key === name);
  const findShortOption = (alias: string) => optionEntries.find(([, spec]) => spec.alias === alias);

  const addPositional = (token: Token): boolean => {
    const entry = argEntries[argIndex];
    if (!entry) {
      throw new CommandArgumentError(`Unexpected argument "${token.value}"`);
    }
    const [name, spec] = entry;

    if (spec.type === 'text') {
      args[name] = input.slice(token.start).trim();
      return true; // consumed the rest of the input
    }
    if (spec.variadic) {
      ((args[name] as unknown[] | undefined) ??= []).push(coerce(name, spec.type, token.value));
    } else {
      args[name] = coerce(name, spec.type, token.value);
      argIndex++;
    }
    return false;
  };

  for (let t = 0; t < tokens.length; t++) {
    const token = tokens[t];
    const isOptionLike = !optionsEnded && !token.quoted;

    if (isOptionLike && token.value === '--') {
      optionsEnded = true;
      continue;
    }

    const optionMatch = isOptionLike
      ? /^(--[^=\s]+|-[A-Za-z])(?:=(.*))?$/s.exec(token.value)
      : null;
    if (!optionMatch) {
      if (addPositional(token)) {
        break;
      }
      continue;
    }

    const [, flag, inlineValue] = optionMatch;
    let negated = false;
    let found: [string, OptionSpec] | undefined;
    if (flag.startsWith('--')) {
      const name = flag.slice(2);
      found = findLongOption(name);
      if (!found && name.startsWith('no-')) {
        const candidate = findLongOption(name.slice(3));
        if (candidate?.[1].type === 'boolean') {
          found = candidate;
          negated = true;
        }
      }
    } else {
      found = findShortOption(flag.slice(1));
    }
    if (!found) {
      throw new CommandArgumentError(`Unknown option "${flag}"`);
    }

    const [name, spec] = found;
    if (name in options) {
      throw new CommandArgumentError(`Option "--${name}" was given more than once`);
    }

    if (spec.type === 'boolean') {
      if (negated && inlineValue !== undefined) {
        throw new CommandArgumentError(`Option "${flag}" does not take a value`);
      }
      const value = inlineValue === undefined ? true : coerce(`--${name}`, 'boolean', inlineValue);
      options[name] = negated ? !value : value;
    } else {
      let rawValue = inlineValue;
      if (rawValue === undefined) {
        const next = tokens[++t];
        if (!next) {
          throw new CommandArgumentError(`Option "--${name}" requires a value (${spec.type})`);
        }
        rawValue = next.value;
      }
      options[name] = coerce(`--${name}`, spec.type, rawValue);
    }
  }

  for (const [name, spec] of argEntries) {
    args[name] = finalize(name, spec, args[name]);
  }
  for (const [name, spec] of optionEntries) {
    options[name] = finalize(`--${name}`, spec, options[name]);
  }

  return {args, options};
}

function finalize(label: string, spec: ArgSpec | OptionSpec, value: unknown): unknown {
  const variadic = 'variadic' in spec && spec.variadic;
  const missing = value === undefined || (variadic && (value as unknown[]).length === 0);

  if (missing) {
    if (spec.default !== undefined) {
      return variadic ? [spec.default] : spec.default;
    }
    if (spec.required) {
      throw new CommandArgumentError(
        `Missing required ${label.startsWith('--') ? 'option' : 'argument'} "${label}"`
      );
    }
    return variadic ? [] : undefined;
  }
  return value;
}

const TRUE_VALUES = ['true', 'yes', 'y', 'on', '1'];
const FALSE_VALUES = ['false', 'no', 'n', 'off', '0'];

function coerce(label: string, type: ValueType | 'text', raw: string): RawValue {
  switch (type) {
    case 'number': {
      const value = Number(raw);
      if (raw.trim() === '' || !Number.isFinite(value)) {
        throw new CommandArgumentError(`"${label}" must be a number, but got "${raw}"`);
      }
      return value;
    }
    case 'boolean': {
      const normalized = raw.toLowerCase();
      if (TRUE_VALUES.includes(normalized)) {
        return true;
      }
      if (FALSE_VALUES.includes(normalized)) {
        return false;
      }
      throw new CommandArgumentError(`"${label}" must be a boolean (true/false), but got "${raw}"`);
    }
    default:
      return raw;
  }
}
