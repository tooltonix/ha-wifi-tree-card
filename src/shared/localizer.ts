/** Texts, numbers and dates in the language of the user. */

type Params = Record<string, string | number>;
type Table<Key extends string> = Partial<Record<Key, string>>;

/** The base of keys that exist as `…_one` and `…_other`. */
export type PluralOf<Key extends string> = Key extends `${infer Base}_other` ? Base : never;

export interface Localizer<Key extends string> {
  /** For sorting and numbers. */
  locale: string;
  /** The language of the texts: English if there is no translation. */
  language: string;
  t(key: Key, params?: Params): string;
  plural(key: PluralOf<Key>, count: number, params?: Params): string;
  list(items: string[]): string;
  number(value: number, digits?: number): string;
  dateTime(value: number): string;
}

function usable(language: string): string {
  try {
    return Intl.getCanonicalLocales(language)[0] ?? 'en';
  } catch {
    return 'en';
  }
}

/** `timeFormat` is the Home Assistant profile setting: "12", "24" or anything else. */
export function createLocalizer<Key extends string>(
  tables: { en: Record<Key, string> } & Record<string, Table<Key>>,
  wanted: string,
  timeFormat?: string,
): Localizer<Key> {
  const locale = usable(wanted);
  const table = tables[locale.split('-')[0] as string];
  // Dates contain words, so they use the language of the texts.
  const language = table ? locale : 'en';
  const t = (key: Key, params: Params = {}): string =>
    (table?.[key] ?? tables.en[key] ?? key).replace(/\{(\w+)\}/g, (match, name: string) =>
      String(params[name] ?? match),
    );
  const numbers = new Intl.NumberFormat(locale);
  // The language of the user decides about 12 or 24 hours, even without a translation.
  const hourCycle =
    timeFormat === '24'
      ? 'h23'
      : new Intl.DateTimeFormat(locale, { hour: 'numeric' }).resolvedOptions().hourCycle;
  const dates = new Intl.DateTimeFormat(language, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    ...(timeFormat === '12' ? { hour12: true } : { hourCycle }),
  });
  const lists = new Intl.ListFormat(language);
  const plurals = new Intl.PluralRules(language);
  return {
    locale,
    language,
    t,
    plural: (key, count, params) =>
      t(`${key}_${plurals.select(count) === 'one' ? 'one' : 'other'}` as Key, {
        ...params,
        count: numbers.format(count),
      }),
    list: (items) => lists.format(items),
    number: (value, digits) =>
      digits === undefined
        ? numbers.format(value)
        : new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(value),
    dateTime: (value) => dates.format(value),
  };
}
