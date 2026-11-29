/**
 * This encapsulates access to application configuration.
 * Instead of accessing __POINZ_CONFIG__ in various components/places, use this module instead.
 *
 * In a unit-test environment (our files are loaded and run via nodeJS) there is no __POINZ_CONFIG__ set.
 *
 * In vite dev serve + production build, __POINZ_CONFIG__ is set via vite's "define" (see vite.config.ts)
 */
export interface AppConfig {
  env?: 'dev' | 'production' | 'test';
  dev?: 'dev';
  version: string;
  buildTime: number;
  changeLog: PoinzChangelogItem[];
  vcsInfo?: {branch: string; hash: string};
  APP_STATUS_IDENTIFIER: string;
}

const appConfig: Omit<AppConfig, 'APP_STATUS_IDENTIFIER'> =
  typeof __POINZ_CONFIG__ !== 'undefined'
    ? __POINZ_CONFIG__
    : {env: 'test', version: 'test', buildTime: 0, changeLog: []};

const config: AppConfig = {
  ...appConfig,
  APP_STATUS_IDENTIFIER: 'poinzstatus'
};
export default config;
