/**
 * Fixtures that are loaded in "beforeEach" hooks of the specs and stored on the mocha context (`this`).
 * Specs must use `function () {}` (not arrow functions) in order to access `this`.
 */
type UserFixture = typeof import('../fixtures/users/default.json');
type StoryFixture = (typeof import('../fixtures/stories.json'))[number];

declare namespace Mocha {
  interface Context {
    user: UserFixture;
    sergio: UserFixture;
    stories: StoryFixture[];
  }
}

interface Window {
  /** The redux store of the Poinz client, exposed for debugging. Not used by the tests. */
  __POINZ_REDUX_STORE__?: unknown;
}
