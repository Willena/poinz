import {PostHog} from 'posthog-node';
import getLogger from './getLogger.js';

const logger = getLogger('analytics');

// Initialize PostHog with environment variables or default to disabled
const POSTHOG_API_KEY = process.env.POSTHOG_API_KEY;
const POSTHOG_HOST = process.env.POSTHOG_HOST || 'https://app.posthog.com';

let posthogClient: PostHog | undefined;

if (POSTHOG_API_KEY) {
  posthogClient = new PostHog(POSTHOG_API_KEY, {
    host: POSTHOG_HOST,
    flushAt: 20, // Batch size for events
    flushInterval: 10000 // Flush interval in milliseconds
  });
  logger.info('PostHog analytics initialized');
} else {
  logger.info('PostHog analytics disabled (no API key provided)');
}

export function trackEvent(
  event: string,
  properties: Record<string, unknown> = {},
  userId: string | null = null
): void {
  if (!posthogClient) {
    return;
  }

  try {
    posthogClient.capture({
      distinctId: userId || 'anonymous',
      event,
      properties
    });
  } catch (error) {
    logger.error('Failed to track event', {error: getErrorMessage(error), event});
  }
}

export function shutdownAnalytics(): Promise<void> {
  if (posthogClient) {
    return posthogClient.flush().then(
      () => undefined,
      (error: unknown) => {
        logger.error('Error flushing PostHog events', {error: getErrorMessage(error)});
      }
    );
  }
  return Promise.resolve();
}

const getErrorMessage = (error: unknown): string | undefined =>
  error instanceof Error ? error.message : undefined;
