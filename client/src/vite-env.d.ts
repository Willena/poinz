/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_PUBLIC_POSTHOG_KEY: string;
  readonly VITE_PUBLIC_POSTHOG_HOST: string;
  // more env variables can be declared here
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

/**
 * One item of the changelog, parsed from CHANGELOG.md at build time (see viteConfig/parseChangelogMd).
 */
interface PoinzChangelogItem {
  version: string;
  date: string;
  changes: string[];
}

/**
 * Replaced at build time by vite's "define" (see vite.config.ts).
 * "env" is only set for production builds, "dev" and "vcsInfo" only for dev builds.
 * Not defined at all in the unit-test environment (see services/appConfig).
 */
interface PoinzBuildConfig {
  buildTime: number;
  changeLog: PoinzChangelogItem[];
  version: string;
  env?: 'production';
  dev?: 'dev';
  vcsInfo?: {branch: string; hash: string};
}

declare const __POINZ_CONFIG__: PoinzBuildConfig;

interface Window {
  /** Set by the Redux DevTools browser extension (if installed) */
  __REDUX_DEVTOOLS_EXTENSION_COMPOSE__?: typeof import('redux').compose;
  /** Set by the Cypress test runner */
  Cypress?: unknown;
  /** The redux store, leaked for debugging purposes during cypress tests (see state/configureStore) */
  __POINZ_REDUX_STORE__?: import('./state/types').AppStore;
}
