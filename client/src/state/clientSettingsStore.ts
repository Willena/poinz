import type {Store} from 'redux';

import type {AppAction, AppState} from './types';

const POINZ_NAMESPACE = 'poinz_';

/**
 * The languages that Poinz supports
 */
export type Language = 'en' | 'de';

/**
 * The client settings that are persisted in the browser's localStorage (as strings, with prefix "poinz_").
 * The type of each property is the type of the value in our redux state, that is persisted on change.
 */
export interface ClientSettings {
  presetLanguage: Language | undefined;
  hideNewUserHints: boolean;
  markdownEnabled: boolean;
  backlogWidth: number;
  presetUserName: string | null | undefined;
  presetEmail: string | null | undefined;
  presetAvatar: number;
  presetUserId: string | null | undefined;
}

export type ClientSettingKey = keyof ClientSettings;

type PersistableValue = ClientSettings[ClientSettingKey];

interface Persister {
  key: ClientSettingKey;
  selector: (state: AppState) => PersistableValue;
  oldStateValue?: PersistableValue;
}

const persisters: Persister[] = [];

/**
 *
 * @param key The key that should be used to store the value in localStorage
 * @param selector A selector function that must return the value from the redux state that should be persisted on change
 */
export const persistOnStateChange = <K extends ClientSettingKey>(
  key: K,
  selector: (state: AppState) => ClientSettings[K]
): void => {
  persisters.push({
    key,
    selector
  });
};

/**
 * called once during initialization of the Poinz client app
 *
 * @param store The redux store
 */
export const registerReduxStore = (store: Store<AppState, AppAction>): void => {
  const onStoreChange = () => {
    const reduxNextState = store.getState();
    persisters.forEach((persister) => {
      const newStateValue = persister.selector(reduxNextState);
      if (persister.oldStateValue !== newStateValue) {
        persister.oldStateValue = newStateValue;
        setItem(persister.key, newStateValue);
      }
    });
  };
  store.subscribe(onStoreChange);
};

export function getItem(key: ClientSettingKey): string | null {
  return localStorage.getItem(POINZ_NAMESPACE + key);
}

function setItem(key: ClientSettingKey, value: PersistableValue): void {
  localStorage.setItem(POINZ_NAMESPACE + key, String(value ?? ''));
}

/**
 * The language is read from localStorage and thus untrusted: only supported languages are returned.
 */
export const getPresetLanguage = (): Language | undefined => {
  const language = getItem('presetLanguage');
  return language === 'en' || language === 'de' ? language : undefined;
};
export const setPresetLanguage = (language: Language): void => setItem('presetLanguage', language);
