import React, {useState} from 'react';
import type {ReactNode} from 'react';

import {getPresetLanguage, setPresetLanguage} from '../state/clientSettingsStore';
import type {Language} from '../state/clientSettingsStore';
import translationsEN from '../assets/i18n/en.json';
import translationsDE from '../assets/i18n/de.json';
import {getLocalizedFormats} from './timeUtil';
import type {LocalizedFormats} from './timeUtil';

export type {Language};

/**
 * All keys of our translations. The english translations (en.json) define the keys. German (de.json) must provide the very same keys.
 */
export type TranslationKey = keyof typeof translationsEN;

/**
 * Values for the interpolation placeholders (%{someKey}) of a translation
 */
export type TranslationData = Record<string, string | number | null | undefined>;

export type TranslateFunction = (translationKey: TranslationKey, data?: TranslationData) => string;

export interface L10nContextValue {
  t: TranslateFunction;
  setLanguage: (lang: Language) => void;
  language: Language;
  format: LocalizedFormats;
}

const DEFAULT_LANGUAGE: Language = 'en';
const INTERPOLATION_REGEX = /%\{(.*?)\}/g;

const dictionary: Record<Language, Record<TranslationKey, string>> = {
  en: translationsEN,
  de: translationsDE
};

// There is no default value: components using the context are always rendered inside of "WithL10n"
// eslint-disable-next-line react-refresh/only-export-components
export const L10nContext = React.createContext<L10nContextValue>(
  undefined as unknown as L10nContextValue
);

/**
 * Wraps given children in Context Provider.
 *
 * Provides "t" "setLanguage" and "language"  to Children (via react's useContext)
 * Usage:
 *   const {t} = useContext(L10nContext);
 *   return <div >{t('room')}</div>;
 *
 */
export const WithL10n = ({children}: {children?: ReactNode}) => {
  const initialLanguage = getPresetLanguage() || DEFAULT_LANGUAGE;
  let currentPhrases = dictionary[initialLanguage];
  const initTranslatorState: L10nContextValue = {
    t,
    setLanguage,
    language: initialLanguage,
    format: getLocalizedFormats(initialLanguage)
  };

  const [translator, setTranslator] = useState(initTranslatorState);

  return <L10nContext.Provider value={translator}>{children}</L10nContext.Provider>;

  /**
   * The most-used method! "t" in most components.
   * Lookup given translationKey in current dictionary (according to currently set language).
   * Can interpolate translations with given data. Interpolation pattern is %{somePropertyKeyHere}
   */
  function t(translationKey: TranslationKey, data?: TranslationData): string {
    let phrase: string;
    if (typeof currentPhrases[translationKey] === 'string') {
      phrase = currentPhrases[translationKey];
    } else {
      phrase = `!!!${translationKey}!!!`;
    }
    if (!data) {
      return phrase;
    }

    // Interpolate: Creates a `RegExp` object for each interpolation placeholder.
    return phrase.replace(INTERPOLATION_REGEX, function (expression, argument: string) {
      if (!Object.prototype.hasOwnProperty.call(data, argument) || data[argument] === null) {
        return expression;
      }
      return String(data[argument]);
    });
  }

  function setLanguage(lang: Language) {
    setPresetLanguage(lang);
    currentPhrases = dictionary[lang];
    setTranslator({
      t,
      setLanguage,
      language: lang,
      format: getLocalizedFormats(lang)
    });
  }
};
