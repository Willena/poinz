import type {ClientStory} from '../src/state/stories/storiesReducer';

// "expect.stringMatching" is typed as "any" by @types/jest
export const EXPECT_UUID_MATCHING: unknown = expect.stringMatching(
  new RegExp(
    /^([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}|[-a-z0-9_]{21})$/ // match "old" uuidv4 (lowercase) and "new" nanoid with custom alphabet (no uppercase letters)
  )
);

/**
 * Creates a story as it is stored in the redux state. Only "id" is mandatory, all other (required) properties get a dummy default.
 */
export function createClientStory(
  story: Pick<ClientStory, 'id'> & Partial<ClientStory>
): ClientStory {
  return {title: '', createdAt: 0, ...story};
}
