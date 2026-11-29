import fs from 'fs';
import chalk from 'chalk';

import {buildSpecs, stringifySpec, OPENAPI_FILE, ASYNCAPI_FILE} from './apiSpecs/buildSpecs.mjs';
import {validateOpenApi, validateAsyncApi} from './apiSpecs/validateSpecs.mjs';

/**
 * Generates the API specifications (OpenAPI for the REST api, AsyncAPI for the websocket communication) from the types in shared/src
 * (single source of truth, see docu/api/README.md).
 *
 *   node docu/src/generateApiSpecs.mjs            writes docu/api/openapi.yaml and docu/api/asyncapi.yaml
 *   node docu/src/generateApiSpecs.mjs --check    exits with 1 if the committed files are outdated or do not pass validation. Writes nothing.
 */
const checkOnly = process.argv.includes('--check');

run().catch((err) => {
  console.error(chalk.red(err.stack || err));
  process.exit(1);
});

async function run() {
  console.log(chalk.blue.bold('Generating API specifications from shared/src ...'));
  const {openapi, asyncapi} = await buildSpecs();
  const generated = [
    {file: OPENAPI_FILE, text: stringifySpec(openapi, 'openapi'), validate: validateOpenApi},
    {file: ASYNCAPI_FILE, text: stringifySpec(asyncapi, 'asyncapi'), validate: validateAsyncApi}
  ];

  let failed = false;
  for (const {file, text, validate} of generated) {
    const shortName = file.substring(file.lastIndexOf('docu/'));

    const {errors, warnings} = await validate(text);
    warnings.forEach((w) => console.warn(chalk.yellow(`  warning ${shortName}: ${w}`)));
    errors.forEach((e) => console.error(chalk.red(`  error ${shortName}: ${e}`)));
    if (errors.length) {
      failed = true;
      console.error(chalk.red(`${shortName} is NOT valid (${errors.length} errors)`));
    }

    if (checkOnly) {
      const committed = fs.existsSync(file) ? fs.readFileSync(file, 'utf-8') : undefined;
      if (committed !== text) {
        failed = true;
        console.error(
          chalk.red(
            `${shortName} is ${
              committed === undefined ? 'missing' : 'outdated'
            }. Run "npm run api" and commit the result.`
          )
        );
      } else {
        console.log(
          chalk.green(`${shortName} is up to date`) + (errors.length ? '' : ' and valid')
        );
      }
    } else if (!errors.length) {
      fs.writeFileSync(file, text, 'utf-8');
      console.log(`  wrote ${shortName}`);
    }
  }

  if (failed) {
    process.exit(1);
  }
}
