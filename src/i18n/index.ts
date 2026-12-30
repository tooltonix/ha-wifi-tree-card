import de from './de.json';
import en from './en.json';

export type Key = keyof typeof en;

const TABLES: Record<string, Record<Key, string>> = { en, de };

/** The language of the texts: English if there is no translation. */
export const languageOf = (wanted: string): string => {
  const language = wanted.split('-')[0] as string;
  return language in TABLES ? language : 'en';
};

export const translate = (wanted: string, key: Key): string =>
  (TABLES[languageOf(wanted)] as Record<Key, string>)[key];
