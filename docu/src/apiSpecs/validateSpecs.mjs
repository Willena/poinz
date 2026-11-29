import {createRequire} from 'module';
import YAML from 'yaml';
import Ajv2020 from 'ajv/dist/2020.js';
import {Parser} from '@asyncapi/parser';
import {Validator} from '@seriousme/openapi-schema-validator';

const require = createRequire(import.meta.url);

// Spectral's packages are CommonJS
const {Spectral, Document} = require('@stoplight/spectral-core');
const Parsers = require('@stoplight/spectral-parsers');
const {oas} = require('@stoplight/spectral-rulesets');

const SEVERITY_ERROR = 0;
const SEVERITY_WARNING = 1;

/**
 * Rules that we deliberately do not follow:
 *  - oas3-unused-component: the document contains all domain types and REST DTOs of the shared package (for code generators), also those that are no operation's parameter or response.
 *  - asyncapi-latest-version: we stay at AsyncAPI 3.0.0
 */
const IGNORED_RULES = ['oas3-unused-component', 'asyncapi-latest-version'];

/**
 * @typedef {{errors: string[], warnings: string[]}} ValidationResult
 */

/**
 * Validates the given OpenAPI document (yaml text): against the OpenAPI 3.1 json schema, and with the "oas" ruleset of Spectral (which also resolves all references).
 *
 * @param {string} yamlText
 * @return {Promise<ValidationResult>}
 */
export async function validateOpenApi(yamlText) {
  const errors = [];
  const warnings = [];

  const schemaResult = await new Validator().validate(YAML.parse(yamlText));
  if (!schemaResult.valid) {
    (schemaResult.errors || []).forEach((e) =>
      errors.push(`OpenAPI schema: ${e.instancePath} ${e.message}`)
    );
  }

  const spectral = new Spectral();
  spectral.setRuleset(oas);
  const results = await spectral.run(new Document(yamlText, Parsers.Yaml, 'openapi.yaml'));
  results
    .filter((r) => !IGNORED_RULES.includes(r.code))
    .forEach((r) => {
      const message = `${r.code}: ${r.message} (${r.path.join('/')})`;
      if (r.severity === SEVERITY_ERROR) {
        errors.push(message);
      } else if (r.severity === SEVERITY_WARNING) {
        warnings.push(message);
      }
    });
  return {errors, warnings};
}

/**
 * Validates the given AsyncAPI document (yaml text) with the official AsyncAPI parser (document structure, references ...).
 * Additionally validates the examples of all messages against the payload schemas (the parser does not do that for our "$ref"-ed payloads).
 *
 * @param {string} yamlText
 * @return {Promise<ValidationResult>}
 */
export async function validateAsyncApi(yamlText) {
  const errors = [];
  const warnings = [];
  const {diagnostics} = await new Parser().parse(yamlText);
  validateMessageExamples(YAML.parse(yamlText)).forEach((e) => errors.push(e));
  diagnostics
    .filter((d) => !IGNORED_RULES.includes(d.code))
    .forEach((d) => {
      const message = `${d.code}: ${d.message} (${d.path.join('/')})`;
      if (d.severity === SEVERITY_ERROR) {
        errors.push(message);
      } else if (d.severity === SEVERITY_WARNING) {
        warnings.push(message);
      }
    });
  return {errors, warnings};
}

/**
 * Creates a function "schemaName -> compiled ajv validator" for the given schemas ("components/schemas" of the specs).
 * The "format"s are annotations only (custom formats, no validation), the "pattern"s that the generator adds along with them do the work.
 *
 * @param {object} componentSchemas
 */
export function createSchemaValidators(componentSchemas) {
  const ajv = new Ajv2020({strict: false});
  const formats = new Set();
  const collectFormats = (node) => {
    if (Array.isArray(node)) {
      node.forEach(collectFormats);
    } else if (node && typeof node === 'object') {
      if (typeof node.format === 'string') {
        formats.add(node.format);
      }
      Object.values(node).forEach(collectFormats);
    }
  };
  collectFormats(componentSchemas);
  formats.forEach((format) => ajv.addFormat(format, true));

  ajv.addSchema({components: {schemas: componentSchemas}}, 'spec');
  const cache = {};
  return (schemaName) => {
    if (!cache[schemaName]) {
      cache[schemaName] = ajv.getSchema(`spec#/components/schemas/${schemaName}`);
      if (!cache[schemaName]) {
        throw new Error(`No schema "${schemaName}"`);
      }
    }
    return cache[schemaName];
  };
}

export function formatAjvErrors(errors) {
  return (errors || [])
    .slice(0, 3)
    .map((e) => `${e.instancePath || '/'} ${e.message}`)
    .join('; ');
}

/**
 * Validates all examples of all messages against their payload schema, and each command / event example also against the union ("AnyCommand", "AnyPoinzEvent").
 *
 * @param {object} asyncapi The AsyncAPI document
 * @return {string[]} error messages
 */
export function validateMessageExamples(asyncapi) {
  const errors = [];
  const validators = createSchemaValidators(asyncapi.components.schemas);
  Object.entries(asyncapi.components.messages).forEach(([key, message]) => {
    (message.examples || []).forEach((example) => {
      const schemaName = message.payload.$ref.split('/').pop();
      const targets = [schemaName];
      if (/(Command|Event)$/.test(key) && !key.startsWith('any')) {
        targets.push(key.endsWith('Command') ? 'AnyCommand' : 'AnyPoinzEvent');
      }
      targets.forEach((target) => {
        const validate = validators(target);
        if (!validate(example.payload)) {
          errors.push(
            `Example "${
              example.name
            }" of message ${key} is not valid against ${target}: ${formatAjvErrors(
              validate.errors
            )}`
          );
        }
      });
    });
  });
  return errors;
}
