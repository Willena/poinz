import path from 'path';
import {fileURLToPath} from 'url';

/**
 * Configuration of migrate-mongo (see https://github.com/seppevs/migrate-mongo).
 *
 * The migrate-mongo CLI cannot load typescript. Thus, this file and the migrations are compiled with "tsc -p tsconfig.migrations.json"
 * (to "dist-migrations") before migrate-mongo is run. See the "migrate" scripts in package.json.
 *
 * The compiled files are ES modules (the package is "type": "module"). migrate-mongo loads the config either via "require" (node >= 22: the module namespace is returned)
 * or via "import" (older node versions: the "default" export is used). Thus, the config is exported both as named exports and as default export.
 */
export interface MigrateMongoConfig {
  mongodb: {
    url: string;
    databaseName: string;
    options: Record<string, unknown>;
  };
  migrationsDir: string;
  changelogCollectionName: string;
  migrationFileExtension: string;
}

export const mongodb: MigrateMongoConfig['mongodb'] = {
  url: 'mongodb://localhost:27017/poinz',

  databaseName: '',

  options: {
    useNewUrlParser: true,
    useUnifiedTopology: true
    //   connectTimeoutMS: 3600000, // increase connection timeout to 1 hour
    //   socketTimeoutMS: 3600000, // increase socket timeout to 1 hour
  }
};

// The migrations dir, can be an relative or absolute path. Only edit this when really necessary.
// (the compiled migrations are located next to the compiled config, in the "migrations" folder)
export const migrationsDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'migrations');

// The mongodb collection where the applied changes are stored. Only edit this when really necessary.
export const changelogCollectionName = 'changelog';

// The file extension to create migrations and search for in migration dir
export const migrationFileExtension = '.js';

const config: MigrateMongoConfig = {
  mongodb,
  migrationsDir,
  changelogCollectionName,
  migrationFileExtension
};

export default config;
