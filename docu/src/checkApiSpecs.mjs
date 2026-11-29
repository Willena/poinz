import fs from 'fs';
import path from 'path';
import vm from 'vm';
import chalk from 'chalk';
import babel from '@babel/core';

import settings from '../docuSettings.mjs';
import {buildSpecs} from './apiSpecs/buildSpecs.mjs';
import {FORMAT_RENAMES} from './apiSpecs/sharedSchemas.mjs';
import {
  createSchemaValidators,
  formatAjvErrors,
  validateMessageExamples
} from './apiSpecs/validateSpecs.mjs';

/**
 * Consistency checks for the API specs (run with "npm run api:consistency"):
 *
 *  1. All JSON schemas compile, all examples in the AsyncAPI document are valid, and invalid variations of them are rejected (the generated schemas discriminate).
 *  2. All real events that are stored in the client tests (client/test/integration/eventActionReducersScenarios/events/*.json) are valid events.
 *  3. The runtime validation schemas of the server's command handlers (tv4, gathered by docu/src/gatherData.mjs) and the base command schema match the types in shared/src.
 *  4. The documentation in the types ("Produces: ...", "Produced by ...", restricted events) matches the events that the command handlers really produce.
 *
 * Differences that are known and accepted must be listed in KNOWN_DIFFERENCES (with the reason). The script exits with 1 on every other difference.
 */

/**
 * id -> reason. The ids are printed in the report.
 */
const KNOWN_DIFFERENCES = {
  'payload:setRoomConfig/autoReveal':
    'tv4 ignores the invalid property schema ["boolean","undefined","null"] (an array instead of an object). The server does not validate the types, see the doc of SetRoomConfigCommandPayload. Fix on the server: {type: ["boolean","null"]}',
  'payload:setRoomConfig/withConfidence': 'same as autoReveal',
  'payload:setRoomConfig/issueTrackingUrl':
    'same as autoReveal, fix on the server: {type: ["string","null"]}',
  'format-accepts-empty-string':
    'tv4 does not validate empty strings against custom formats (see validateStringFormat in server/src/validation/customFormats). The generated patterns are stricter, which is what the types document (e.g. username: 3 to 80 characters). Fix on the server: schema "minLength" (e.g. username: 3).'
};

// properties with a custom format whose runtime validation accepts the empty string (the pattern does not), collected while comparing the schemas
const emptyStringFormatProps = [];

const dirname = path.dirname(new URL(import.meta.url).pathname);
const scenarioEventsDir = path.resolve(
  dirname,
  '../../client/test/integration/eventActionReducersScenarios/events'
);

const problems = []; // {id, message}
const info = [];

main().catch((err) => {
  console.error(chalk.red(err.stack || err));
  process.exit(1);
});

async function main() {
  console.log(chalk.blue.bold('Checking API specs against server and shared types ...'));
  const {schemas, asyncapi, commandNames, eventNames, gathered} = await buildSpecs();

  const validators = createSchemaValidators(asyncapi.components.schemas);
  checkExamples({asyncapi, validators});
  checkDiscrimination({asyncapi, validators, commandNames});
  checkScenarioEvents({validators, eventNames});
  await checkRuntimeSchemas({schemas, commandNames, gathered});
  checkProducedEventDocs({schemas, commandNames, eventNames, gathered});

  report();
}

/* ------------------------------------------------------------------------------------------ 1. + 2. schemas, examples */

function checkExamples({asyncapi}) {
  const errors = validateMessageExamples(asyncapi);
  errors.forEach((message, i) => problems.push({id: `example:${i}`, message}));
  const count = Object.values(asyncapi.components.messages).reduce(
    (total, m) => total + (m.examples || []).length,
    0
  );
  info.push(`${count} message examples are valid (single envelope and union)`);
}

/**
 * Takes every example command, breaks it in different ways and expects the schema to reject it.
 */
function checkDiscrimination({asyncapi, validators, commandNames}) {
  let negatives = 0;
  const validateAny = validators('AnyCommand');
  commandNames.forEach((commandName) => {
    const message = asyncapi.components.messages[`${commandName}Command`];
    const valid = message.examples[0].payload;
    const payloadSchema = asyncapi.components.schemas[`${capitalize(commandName)}CommandPayload`];
    const mutations = {
      'unknown command name': (c) => ({...c, name: 'noSuchCommand'}),
      'missing id': ({id, ...c}) => c,
      'uppercase roomId': (c) => ({...c, roomId: 'Team-Sprint'}),
      'roomId with whitespace': (c) => ({...c, roomId: 'team sprint'}),
      'empty roomId': (c) => ({...c, roomId: ''}),
      'userId is no id': (c) => ({...c, userId: 'ABC'}),
      'id with uppercase nanoid': (c) => ({...c, id: 'AbCdEfGhIjKlMnOpQrStU'}),
      'additional envelope property': (c) => ({...c, foo: 'bar'}),
      'additional payload property': (c) => ({...c, payload: {...c.payload, foo: 'bar'}}),
      'payload is no object': (c) => ({...c, payload: 'x'})
    };
    (payloadSchema.required || []).forEach((prop) => {
      mutations[`missing payload property "${prop}"`] = (c) => {
        const {[prop]: omitted, ...rest} = c.payload;
        return {...c, payload: rest};
      };
    });
    Object.entries(payloadSchema.properties || {}).forEach(([prop, propSchema]) => {
      const wrongValue = wrongTypeValue(propSchema, asyncapi.components.schemas);
      if (wrongValue !== undefined && prop in valid.payload) {
        mutations[`wrong type of payload property "${prop}"`] = (c) => ({
          ...c,
          payload: {...c.payload, [prop]: wrongValue}
        });
      }
    });
    if (commandName !== 'joinRoom') {
      mutations['missing userId (only allowed for joinRoom)'] = null; // not a schema constraint (userId is optional in the envelope), see below
    }
    Object.entries(mutations).forEach(([description, mutate]) => {
      if (!mutate) {
        return;
      }
      negatives++;
      const invalid = mutate(valid);
      if (validateAny(invalid)) {
        problems.push({
          id: `discrimination:${commandName}:${description}`,
          message: `Invalid command accepted by AnyCommand (${commandName}: ${description}): ${JSON.stringify(
            invalid
          ).slice(0, 200)}`
        });
      }
    });

    // a payload of another command must not be accepted (only if the other command's payload differs)
    commandNames
      .filter((other) => other !== commandName)
      .forEach((other) => {
        const otherPayloadSchema =
          asyncapi.components.schemas[`${capitalize(other)}CommandPayload`];
        const validatePayload = validators(`${capitalize(other)}CommandPayload`);
        if (!validatePayload(valid.payload)) {
          negatives++;
          if (validators(`${capitalize(other)}Command`)({...valid, name: other})) {
            problems.push({
              id: `discrimination:${commandName}:as:${other}`,
              message: `Payload of ${commandName} accepted as ${other}`
            });
          }
        } else if (JSON.stringify(otherPayloadSchema) === JSON.stringify(payloadSchema)) {
          // same payload structure (e.g. selectStory and reveal): the name is the only discriminator, fine.
        }
      });
  });
  info.push(`${negatives} invalid commands are rejected`);
}

function wrongTypeValue(propSchema, schemas) {
  const schema = propSchema.$ref ? schemas[propSchema.$ref.split('/').pop()] : propSchema;
  const types = Array.isArray(schema.type) ? schema.type : [schema.type];
  if (types.includes('string') && !types.includes('number')) {
    return 12345;
  }
  if (types.includes('number')) {
    return {not: 'a number'};
  }
  if (types.includes('boolean')) {
    return 'yes';
  }
  if (types.includes('array')) {
    return 'not an array';
  }
  return undefined;
}

function checkScenarioEvents({validators, eventNames}) {
  if (!fs.existsSync(scenarioEventsDir)) {
    info.push('no scenario events found, skipped validating real events');
    return;
  }
  const validateAny = validators('AnyPoinzEvent');
  const seen = new Set();
  let count = 0;
  fs.readdirSync(scenarioEventsDir)
    .filter((f) => f.endsWith('.json'))
    .forEach((file) => {
      const events = JSON.parse(fs.readFileSync(path.join(scenarioEventsDir, file), 'utf-8'));
      events.forEach((event, index) => {
        count++;
        seen.add(event.name);
        if (!eventNames.includes(event.name)) {
          problems.push({
            id: `scenario:${file}:${index}:name`,
            message: `${file}[${index}]: unknown event "${event.name}"`
          });
          return;
        }
        const validate = validators(`${capitalize(event.name)}Event`);
        if (!validate(event) || !validateAny(event)) {
          problems.push({
            id: `scenario:${file}:${index}`,
            message: `${file}[${index}] (${event.name}) is no valid event: ${formatAjvErrors(
              validate.errors || validateAny.errors
            )}`
          });
        }
      });
    });
  info.push(
    `${count} real events of the client test scenarios are valid (${seen.size} of ${eventNames.length} event types)`
  );
}

/* ------------------------------------------------------------------------------------------ 3. runtime schemas */

async function checkRuntimeSchemas({schemas, commandNames, gathered}) {
  const baseSchema = await readBaseCommandSchema();

  // envelope
  const tsEnvelope = deref(schemas.AddStoryCommand, schemas);
  compareObjectSchemas({
    id: 'envelope',
    runtime: {...baseSchema, properties: omit(baseSchema.properties, ['payload', 'name'])},
    typed: {...tsEnvelope, properties: omit(tsEnvelope.properties, ['payload', 'name'])}
  });
  // the "name" is a plain string in the base schema (the handler's schema is selected by it)
  if (
    !(baseSchema.properties.name.type === 'string' && baseSchema.properties.name.minLength === 1)
  ) {
    problems.push({
      id: 'envelope:name',
      message: 'base command schema: unexpected definition of "name"'
    });
  }

  commandNames.forEach((commandName) => {
    const handler = gathered.commandHandlerFileData.find((c) => c.commandName === commandName);
    const runtimePayload = handler.schema?.allOf?.[1]?.properties?.payload;
    if (!runtimePayload) {
      problems.push({
        id: `runtime:${commandName}`,
        message: `Could not find the payload schema of command handler "${commandName}"`
      });
      return;
    }
    const typedPayload = deref(schemas[`${capitalize(commandName)}CommandPayload`], schemas);
    compareObjectSchemas({
      id: `payload:${commandName}`,
      runtime: runtimePayload,
      typed: typedPayload
    });
  });
  if (emptyStringFormatProps.length) {
    problems.push({
      id: 'format-accepts-empty-string',
      message: `runtime validation accepts the empty string for: ${emptyStringFormatProps.join(
        ', '
      )}`
    });
  }
  info.push(
    `compared runtime schemas of ${commandNames.length} command handlers with the shared types`
  );
}

const COMPARED_KEYS = [
  'type',
  'format',
  'minLength',
  'maxLength',
  'minItems',
  'maxItems',
  'minimum',
  'maximum'
];
const unrename = Object.fromEntries(Object.entries(FORMAT_RENAMES).map(([k, v]) => [v, k]));

function compareObjectSchemas({id, runtime, typed, ignoreKeys = []}) {
  const diffs = [];
  const diff = (where, message) => diffs.push(`${where || '/'}: ${message}`);
  const typedClone = normalizeTyped(typed);

  const compare = (rt, ts, where) => {
    if (typeof rt !== 'object' || Array.isArray(rt) || rt === null) {
      diff(
        where,
        `runtime schema is not a schema object but ${JSON.stringify(
          rt
        )} - tv4 does not enforce the declared types. Types say ${describe(ts)}`
      );
      return;
    }
    if (['username', 'uuid', 'csvOrJsonDataUrl'].includes(rt.format) && !rt.minLength && where) {
      emptyStringFormatProps.push(`${id}${where}`);
    }
    COMPARED_KEYS.forEach((key) => {
      const rtValue =
        key === 'maxLength' && rt.format === 'email' && rt.maxLength === undefined ? 254 : rt[key];
      const tsValue = ts[key];
      if (
        JSON.stringify(normalizeValue(key, rtValue)) !==
        JSON.stringify(normalizeValue(key, tsValue))
      ) {
        diff(where, `${key}: runtime ${JSON.stringify(rtValue)}, types ${JSON.stringify(tsValue)}`);
      }
    });
    if (rt.type === 'object' || ts.type === 'object') {
      const rtProps = Object.keys(rt.properties || {}).filter((p) => !ignoreKeys.includes(p));
      const tsProps = Object.keys(ts.properties || {}).filter((p) => !ignoreKeys.includes(p));
      tsProps
        .filter((p) => !rtProps.includes(p))
        .forEach((p) => diff(`${where}/${p}`, 'only in types'));
      rtProps
        .filter((p) => !tsProps.includes(p))
        .forEach((p) => diff(`${where}/${p}`, 'only in runtime schema'));
      const rtRequired = [...(rt.required || [])].filter((p) => !ignoreKeys.includes(p)).sort();
      const tsRequired = [...(ts.required || [])].filter((p) => !ignoreKeys.includes(p)).sort();
      if (JSON.stringify(rtRequired) !== JSON.stringify(tsRequired)) {
        diff(
          where,
          `required: runtime ${JSON.stringify(rtRequired)}, types ${JSON.stringify(tsRequired)}`
        );
      }
      if ((rt.additionalProperties === false) !== (ts.additionalProperties === false)) {
        diff(
          where,
          `additionalProperties: runtime ${JSON.stringify(
            rt.additionalProperties
          )}, types ${JSON.stringify(ts.additionalProperties)}`
        );
      }
      rtProps
        .filter((p) => tsProps.includes(p))
        .forEach((p) => compare(rt.properties[p], ts.properties[p], `${where}/${p}`));
    }
    if (rt.type === 'array' || ts.type === 'array') {
      if (rt.items && ts.items) {
        compare(rt.items, ts.items, `${where}[]`);
      } else if (!!rt.items !== !!ts.items) {
        diff(
          where,
          `items: runtime ${JSON.stringify(rt.items)}, types ${JSON.stringify(ts.items)}`
        );
      }
    }
  };

  compare(runtime, typedClone, '');
  diffs.forEach((message) =>
    problems.push({id: `${id}${message.split(':')[0]}`, message: `${id}: ${message}`})
  );
}

/**
 * brings the typed schema to the form of the runtime schemas: original format names, no "null" in optional properties
 */
function normalizeTyped(schema) {
  const copy = JSON.parse(JSON.stringify(schema));
  const visit = (node) => {
    if (node.format && unrename[node.format]) {
      node.format = unrename[node.format];
    }
    if (Array.isArray(node.type)) {
      const withoutNull = node.type.filter((t) => t !== 'null');
      node.type = withoutNull.length === 1 ? withoutNull[0] : withoutNull;
    }
    Object.values(node.properties || {}).forEach(visit);
    if (node.items) {
      visit(node.items);
    }
  };
  visit(copy);
  return copy;
}

function normalizeValue(key, value) {
  if (key === 'type' && Array.isArray(value)) {
    return [...value].sort();
  }
  return value;
}

const describe = (schema) => JSON.stringify(schema.type);

/**
 * Inlines all "$ref"s ("#/components/schemas/X")
 */
function deref(schema, schemas) {
  const visit = (node) => {
    if (Array.isArray(node)) {
      return node.map(visit);
    }
    if (node && typeof node === 'object') {
      if (node.$ref) {
        const target = deref(schemas[node.$ref.split('/').pop()], schemas);
        const {$ref, ...siblings} = node;
        return {...target, ...visit(siblings)};
      }
      return Object.fromEntries(Object.entries(node).map(([k, v]) => [k, visit(v)]));
    }
    return node;
  };
  return visit(schema);
}

const omit = (object, keys) =>
  Object.fromEntries(Object.entries(object).filter(([k]) => !keys.includes(k)));

async function readBaseCommandSchema() {
  const base = path.join(settings.cmdHandlersDirPath, 'commandHandlers');
  const file = ['.ts', '.js'].map((ext) => base + ext).find(fs.existsSync);
  const source = fs.readFileSync(file, 'utf-8');
  const ast = babel.parseSync(source, {
    configFile: false,
    babelrc: false,
    sourceType: 'module',
    parserOpts: {plugins: ['typescript']}
  });
  let literal;
  babel.traverse(ast, {
    VariableDeclarator: ({node}) => {
      if (node.id.name === 'baseCommandSchema') {
        literal = source.substring(node.init.start, node.init.end);
      }
    }
  });
  if (!literal) {
    throw new Error(`baseCommandSchema not found in ${file}`);
  }
  const ctx = {result: undefined};
  vm.createContext(ctx);
  vm.runInContext(`result = ${literal}`, ctx);
  return JSON.parse(JSON.stringify(ctx.result));
}

/* ------------------------------------------------------------------------------------------ 4. documentation of produced events */

function checkProducedEventDocs({schemas, commandNames, eventNames, gathered}) {
  const quoted = (text, allowed) =>
    [...text.matchAll(/"(\w+)"/g)].map((m) => m[1]).filter((n) => allowed.includes(n));

  commandNames.forEach((commandName) => {
    const handler = gathered.commandHandlerFileData.find((c) => c.commandName === commandName);
    const description = schemas[`${capitalize(commandName)}CommandPayload`].description;
    const producesText = description.substring(Math.max(0, description.indexOf('Produces')));
    const documented = new Set(
      description.includes('Produces') ? quoted(producesText, eventNames) : []
    );
    const actual = new Set(handler.events.map((e) => e.eventName));
    compareSets(
      `doc-produces:${commandName}`,
      `Command "${commandName}": events in the doc ("Produces: ...") vs. events pushed by the handler`,
      documented,
      actual
    );
  });

  eventNames
    .filter((e) => e !== 'commandRejected')
    .forEach((eventName) => {
      const description = schemas[`${capitalize(eventName)}EventPayload`].description;
      const match = description.match(/[Pp]roduced by ([^\n]*?)(?:\.\s|\.$|\n|$)/);
      const documented = new Set(match ? quoted(match[1], commandNames) : []);
      const actual = new Set(
        gathered.eventList.find((e) => e.eventName === eventName)?.byCommands || []
      );
      compareSets(
        `doc-produced-by:${eventName}`,
        `Event "${eventName}": commands in the doc ("Produced by ...") vs. commands that push the event`,
        documented,
        actual
      );
    });

  const restrictedByTypes = new Set(schemas.RestrictedEventName.enum);
  const restrictedByHandlers = new Set(
    gathered.eventList.filter((e) => e.restricted).map((e) => e.eventName)
  );
  restrictedByHandlers.add('commandRejected'); // not produced by a command handler
  compareSets(
    'restricted',
    'Restricted events: RestrictedEventName vs. events pushed as restricted',
    restrictedByTypes,
    restrictedByHandlers
  );
}

function compareSets(id, message, documented, actual) {
  const onlyDocumented = [...documented].filter((x) => !actual.has(x));
  const onlyActual = [...actual].filter((x) => !documented.has(x));
  if (onlyDocumented.length || onlyActual.length) {
    problems.push({
      id,
      message: `${message}: only in types ${JSON.stringify(
        onlyDocumented
      )}, only in server ${JSON.stringify(onlyActual)}`
    });
  }
}

/* ------------------------------------------------------------------------------------------ report */

const capitalize = (name) => name.charAt(0).toUpperCase() + name.slice(1);

function report() {
  info.forEach((line) => console.log(chalk.green(`  ok: ${line}`)));

  const known = problems.filter((p) => p.id in KNOWN_DIFFERENCES);
  const unknown = problems.filter((p) => !(p.id in KNOWN_DIFFERENCES));
  known.forEach((p) =>
    console.log(chalk.yellow(`  known: ${p.message}\n         (${KNOWN_DIFFERENCES[p.id]})`))
  );
  unknown.forEach((p) => console.error(chalk.red(`  DIFFERENCE [${p.id}]: ${p.message}`)));

  if (unknown.length) {
    console.error(chalk.red.bold(`\n${unknown.length} differences found.`));
    process.exit(1);
  }
  console.log(chalk.green.bold('\nAll checks passed.'));
}
