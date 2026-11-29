import {useEffect} from 'react';
import posthog from 'posthog-js';

import {useAppSelector} from '../state/hooks';
import {getOwnUserId} from '../state/users/usersSelectors';

export function usePostHogIdentify() {
  const userId = useAppSelector(getOwnUserId);

  useEffect(() => {
    if (userId) {
      posthog.identify(userId);
    }
  }, [userId]);
}
