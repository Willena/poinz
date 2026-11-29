import path from 'path';
import fs from 'fs';
import {fileURLToPath} from 'url';
import {createGenerator} from 'ts-json-schema-generator';

const dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(dirname, '../../..');

export const SHARED_INDEX = path.join(repoRoot, 'shared/src/index.ts');
export const SHARED_TSCONFIG = path.join(repoRoot, 'shared/tsconfig.json');

/**
 * Helper types of the shared package that are not part of the wire protocol (no JSON representation of their own).
 */
const EXCLUDED_DEFINITIONS = [
  'ClientToServerEvents',
  'ServerToClientEvents',
  'CommandPayloadMap',
  'EventPayloadMap'
];

/**
 * Formats that are custom to Poinz (validated by tv4 on the server, see server/src/validation/customFormats.*)
 * and the (non-standard) format name that is written to the specs.
 *
 * "uuid" and "email" are also standard JSON-Schema/OpenAPI formats - but with a different meaning: Poinz' "uuid" accepts nanoids (and lowercase uuidv4) only,
 * Poinz' "email" accepts the empty string (to reset an email). Standard validators and code generators would reject valid ids or map the type to a UUID class.
 * Set a value to its own key to disable the renaming.
 */
export const FORMAT_RENAMES = {
  uuid: 'nanoid-or-uuid',
  email: 'email-or-empty'
};

/**
 * Where the regular expression of a custom format is defined in the server's customFormats module, and how it is used.
 * (The patterns are read from the server sources, so that the specs follow the runtime validation.)
 */
const FORMAT_REGEX_SOURCES = {
  uuid: {constName: 'UUIDv4_OR_NANOID_REGEX'},
  roomId: {constName: 'ROOMID_REGEX'},
  username: {constName: 'USERNAME_REGEX'},
  csvOrJsonDataUrl: {constName: 'CsvJsonDATAURL_REGEX'},
  // tv4 accepts empty values for all formats. Only for the email, the empty string is documented behaviour (setEmail with an empty value resets the email)
  email: {constName: 'EMAIL_REGEX', allowEmpty: true}
};

/**
 * "parseableNumber": the server accepts everything that `parseFloat` can parse (only the beginning of the string needs to be a number)
 */
const PARSEABLE_NUMBER_STRING_PATTERN = '^\\s*[-+]?(Infinity|\\.?[0-9])';

const KEY_ORDER = [
  '$ref',
  'title',
  'description',
  'type',
  'const',
  'enum',
  'format',
  'pattern',
  'minLength',
  'maxLength',
  'minimum',
  'maximum',
  'minItems',
  'maxItems',
  'default',
  'properties',
  'required',
  'additionalProperties',
  'items',
  'oneOf',
  'anyOf',
  'allOf',
  'discriminator'
];

/**
 * Generates JSON schemas for all exported types of "shared/src/index.ts", and post-processes them such that they can be used
 * as "components/schemas" in OpenAPI 3.1 and AsyncAPI 3.0 documents.
 *
 * @return {{schemas: Object<string, object>, strictNames: Set<string>}}
 *  schemas: JSON schema by type name. All "$ref"s are of the form "#/components/schemas/Name"
 *  strictNames: names of the schemas that describe incoming data (client -> server). These are strict ("additionalProperties: false"), as the server validates them that way.
 */
export function generateSchemas() {
  const generator = createGenerator({
    path: SHARED_INDEX,
    tsconfig: SHARED_TSCONFIG,
    type: '*',
    expose: 'export',
    jsDoc: 'extended',
    skipTypeCheck: true,
    sortProps: false,
    encodeRefs: false
  });
  const {definitions} = generator.createSchema('*');

  const collapsed = collapseGenericAliases(definitions);
  const regexSources = readCustomFormatPatterns();

  let schemas = {};
  Object.keys(collapsed)
    .sort()
    .forEach((name) => {
      schemas[name] = collapsed[name];
    });
  EXCLUDED_DEFINITIONS.forEach((name) => delete schemas[name]);

  Object.values(schemas).forEach((schema) =>
    walkSchema(schema, (n) => normalizeNode(n, regexSources))
  );
  Object.values(schemas).forEach((schema) =>
    walkSchema(schema, (n) => dropRedundantSiblings(n, schemas))
  );

  convertUnionsToOneOf(schemas);
  describeEnvelopes(schemas);

  const strictNames = collectStrictNames(schemas);
  Object.entries(schemas).forEach(([name, schema]) => {
    if (!strictNames.has(name)) {
      walkSchema(schema, (n) => {
        if (n.additionalProperties === false) {
          delete n.additionalProperties;
        }
      });
    }
  });

  schemas = Object.fromEntries(Object.entries(schemas).map(([n, s]) => [n, orderSchemaKeys(s)]));
  return {schemas, strictNames};
}

/**
 * The generator emits the generic helper types ("Command<"addStory">", "CommandBase<"addStory",AddStoryCommandPayload>", "PoinzEvent<...>", "EventBase<...>")
 * as definitions, and the exported aliases ("AddStoryCommand") as "$ref" to them. We want one definition per exported name.
 */
function collapseGenericAliases(definitions) {
  const defs = definitions;
  const isGeneric = (name) => name.includes('<');
  const refName = (schema) => decodeURIComponent(schema.$ref.split('/').pop());
  const isPureAlias = (schema) =>
    !!schema.$ref && Object.keys(schema).every((k) => ['$ref', 'description'].includes(k));

  // follows "ExportedAlias -> Generic<"x"> -> GenericBase<"x",Payload>" chains. Returns the name of the definition that has the actual body.
  const terminal = (name) => {
    let current = name;
    while (
      isPureAlias(defs[current]) &&
      (isGeneric(current) || isGeneric(refName(defs[current])))
    ) {
      current = refName(defs[current]);
    }
    return current;
  };

  // name of the generic definition with a body -> name of the exported alias that references it
  const exportedNameOf = {};
  Object.keys(defs)
    .filter((name) => !isGeneric(name))
    .forEach((name) => {
      const target = terminal(name);
      if (target !== name && isGeneric(target)) {
        if (exportedNameOf[target]) {
          throw new Error(`"${target}" is exported twice: ${exportedNameOf[target]} and ${name}`);
        }
        exportedNameOf[target] = name;
      }
    });

  const finalName = (name) => {
    const target = terminal(name);
    if (!isGeneric(target)) {
      return target === name || !isGeneric(name) ? name : target;
    }
    if (!exportedNameOf[target]) {
      throw new Error(`Generic type "${target}" has no exported alias`);
    }
    return exportedNameOf[target];
  };

  const result = {};
  Object.keys(defs)
    .filter((name) => !isGeneric(name))
    .forEach((name) => {
      result[name] = JSON.parse(JSON.stringify(defs[terminal(name)]));
    });

  Object.values(result).forEach((schema) =>
    walkSchema(schema, (n) => {
      if (n.$ref) {
        const name = refName(n);
        const target = isGeneric(name) ? finalName(name) : name;
        if (!result[target]) {
          throw new Error(`Unresolved reference to "${name}"`);
        }
        n.$ref = `#/components/schemas/${target}`;
      }
    })
  );

  return result;
}

/**
 * Depth-first walk through all schema nodes of the given schema (including the given one)
 */
export function walkSchema(schema, fn) {
  if (!schema || typeof schema !== 'object') {
    return;
  }
  fn(schema);
  Object.values(schema.properties || {}).forEach((s) => walkSchema(s, fn));
  if (schema.items) {
    walkSchema(schema.items, fn);
  }
  if (schema.additionalProperties && typeof schema.additionalProperties === 'object') {
    walkSchema(schema.additionalProperties, fn);
  }
  ['oneOf', 'anyOf', 'allOf'].forEach((kw) => (schema[kw] || []).forEach((s) => walkSchema(s, fn)));
}

function normalizeNode(node, regexSources) {
  delete node.$schema;

  if (typeof node.description === 'string') {
    node.description = node.description
      .replace(/\{@link\s+([^}\s]+)\s*\}/g, '`$1`')
      .replace(/ {2,}/g, ' ')
      .replace(/` ([.,;:)])/g, '`$1')
      .trim();
  }

  if (node.format && FORMAT_RENAMES[node.format]) {
    const original = node.format;
    const regex = regexSources[original];
    if (regex && !node.pattern) {
      node.pattern = regex;
    }
    node.format = FORMAT_RENAMES[original];
  } else if (node.format === 'parseableNumber' && includesType(node, 'string')) {
    node.pattern = PARSEABLE_NUMBER_STRING_PATTERN;
  } else if (node.format && regexSources[node.format] && !node.pattern) {
    node.pattern = regexSources[node.format];
  }
}

const includesType = (node, type) =>
  Array.isArray(node.type) ? node.type.includes(type) : node.type === type;

/**
 * A property that references another schema ("$ref") does not need to repeat constraints that the referenced schema already defines.
 */
function dropRedundantSiblings(node, schemas) {
  if (!node.$ref) {
    return;
  }
  const target = schemas[node.$ref.split('/').pop()];
  Object.keys(node).forEach((key) => {
    if (key === '$ref') {
      return;
    }
    const sameAsTarget = JSON.stringify(node[key]) === JSON.stringify(target[key]);
    const genericPayloadDoc = key === 'description' && /Payload$/.test(node.$ref);
    if (sameAsTarget || genericPayloadDoc) {
      delete node[key];
    }
  });
}

/**
 * "anyOf" of the generated command/event unions: all alternatives are mutually exclusive through the `name` constant, thus "oneOf" is the correct keyword.
 */
function convertUnionsToOneOf(schemas) {
  ['AnyCommand', 'AnyPoinzEvent'].forEach((name) => {
    const union = schemas[name];
    if (!union || !union.anyOf) {
      throw new Error(`Expected "${name}" to be a union (anyOf)`);
    }
    union.oneOf = union.anyOf;
    delete union.anyOf;
  });
}

/**
 * Splits the JSDoc of a payload type ("Payload of the "x" command. <description>") into the one-line "summary" and the full "description".
 *
 * @param {string} payloadDescription
 * @return {{summary: string, description: string}}
 */
export function splitPayloadDescription(payloadDescription = '') {
  const paragraphs = payloadDescription.split(/\n\n/);
  const rest = /^Payload of the "\w+" (command|event)\.$/.test(paragraphs[0].trim())
    ? paragraphs.slice(1)
    : paragraphs;
  const description = rest.join('\n\n').trim();
  const firstParagraph = (rest[0] || '').trim();
  const protectedText = firstParagraph.replace(/\b(e\.g|i\.e)\./g, (m) =>
    m.replace(/\./g, '\u0000')
  );
  const [firstSentence] = protectedText.split(/(?<=[.!?])\s+/);
  const summary = (firstSentence || '').replace(/\u0000/g, '.');
  return {summary, description};
}

/**
 * The generated envelope schemas ("AddStoryCommand", "StoryAddedEvent") only carry the generic doc of the envelope type. Use the summary of the payload doc instead.
 */
function describeEnvelopes(schemas) {
  Object.keys(schemas).forEach((name) => {
    const match = name.match(/^(\w+?)(Command|Event)$/);
    const payload = match && schemas[`${name}Payload`];
    if (payload) {
      schemas[name].description = splitPayloadDescription(payload.description).summary;
    }
  });
}

/**
 * Everything that is (transitively) reachable from the commands, plus the REST request types, is validated by the server and thus strict.
 */
function collectStrictNames(schemas) {
  const strict = new Set();
  const visit = (name) => {
    if (strict.has(name)) {
      return;
    }
    strict.add(name);
    walkSchema(schemas[name], (n) => {
      if (n.$ref) {
        visit(n.$ref.split('/').pop());
      }
    });
  };
  ['AnyCommand', 'ErrorLogRequestBody', 'AppStatusQuery'].forEach(visit);
  return strict;
}

function orderSchemaKeys(schema) {
  if (Array.isArray(schema)) {
    return schema.map(orderSchemaKeys);
  }
  if (!schema || typeof schema !== 'object') {
    return schema;
  }
  const isSchemaMap = (key) => key === 'properties';
  const keys = Object.keys(schema);
  const known = KEY_ORDER.filter((k) => keys.includes(k));
  const others = keys.filter((k) => !KEY_ORDER.includes(k)).sort();
  const ordered = {};
  [...known, ...others].forEach((key) => {
    const value = schema[key];
    if (isSchemaMap(key)) {
      ordered[key] = Object.fromEntries(
        Object.entries(value).map(([propName, propSchema]) => [
          propName,
          orderSchemaKeys(propSchema)
        ])
      );
    } else if (['items', 'additionalProperties', 'oneOf', 'anyOf', 'allOf'].includes(key)) {
      ordered[key] = orderSchemaKeys(value);
    } else {
      ordered[key] = value;
    }
  });
  return ordered;
}

/**
 * Reads the regular expressions from the server's custom format definitions (server/src/validation/customFormats.ts or .js)
 * and converts them to patterns that can be used in JSON schema (ECMA 262 regex, no flags).
 *
 * @return {Object<string, string>} pattern by (original) format name
 */
function readCustomFormatPatterns() {
  const basePath = path.join(repoRoot, 'server/src/validation/customFormats');
  const file = ['.ts', '.js'].map((ext) => basePath + ext).find(fs.existsSync);
  if (!file) {
    throw new Error(`Could not find ${basePath}.(ts|js)`);
  }
  const source = fs.readFileSync(file, 'utf-8');

  const patterns = {};
  Object.entries(FORMAT_REGEX_SOURCES).forEach(([format, {constName, allowEmpty}]) => {
    const match = source.match(new RegExp(`const ${constName}\\s*=\\s*/(.+)/([a-z]*);`));
    if (!match) {
      throw new Error(`Could not find regular expression "${constName}" in ${file}`);
    }
    let pattern = match[1].replace(/\\\//g, '/');
    if (match[2].includes('i')) {
      pattern = makeCaseInsensitive(pattern);
    }
    patterns[format] = allowEmpty ? `^$|${pattern}` : pattern;
  });
  return patterns;
}

/**
 * JSON-schema patterns have no flags. Rewrites the given regex source such that it matches case-insensitively without the "i" flag.
 */
export function makeCaseInsensitive(source) {
  if (source.includes('(?')) {
    throw new Error(`Cannot make regular expression case-insensitive: ${source}`);
  }
  const isLetter = (c) => /[a-z]/i.test(c || '');
  let out = '';
  let inClass = false;
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (c === '\\') {
      out += c + source[++i];
    } else if (inClass) {
      if (c === ']') {
        inClass = false;
        out += c;
      } else if (isLetter(c) && source[i + 1] === '-' && isLetter(source[i + 2])) {
        const end = source[i + 2];
        out += `${c.toLowerCase()}-${end.toLowerCase()}${c.toUpperCase()}-${end.toUpperCase()}`;
        i += 2;
      } else if (isLetter(c)) {
        out += c.toLowerCase() + c.toUpperCase();
      } else {
        out += c;
      }
    } else if (c === '[') {
      inClass = true;
      out += c;
    } else if (isLetter(c)) {
      out += `[${c.toLowerCase()}${c.toUpperCase()}]`;
    } else {
      out += c;
    }
  }
  return out;
}

/**
 * Names of all schemas that are reachable from the given root schemas (including the roots)
 */
export function reachableSchemaNames(schemas, rootNames) {
  const result = new Set();
  const visit = (name) => {
    if (result.has(name)) {
      return;
    }
    if (!schemas[name]) {
      throw new Error(`Unknown schema "${name}"`);
    }
    result.add(name);
    walkSchema(schemas[name], (n) => {
      if (n.$ref) {
        visit(n.$ref.split('/').pop());
      }
    });
  };
  rootNames.forEach(visit);
  return result;
}
