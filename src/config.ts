import { type Key, localizer } from './i18n';
import { SORT_KEYS, type SortKey } from './model/build-tree';
import { DEFAULT_THRESHOLDS, type Thresholds } from './model/quality';
import { flag, isMapping, numberWithin, oneOf, text } from './shared/config';

export interface CardConfig {
  entity?: string;
  title?: string;
  language?: string;
  show_offline: boolean;
  show_wifi_standard: boolean;
  group_by_connection: boolean;
  sort_by: SortKey;
  report_wifi_repeaters: boolean;
  thresholds: Thresholds;
}

/** Errors use the language of the page, because Home Assistant shows them in place of the card. */
export const pageLanguage = (): string =>
  (typeof document === 'undefined' ? '' : document.documentElement.lang) || 'en';

export function parseConfig(input: unknown): CardConfig {
  const raw = isMapping(input) ? input : {};
  const { t } = localizer(typeof raw.language === 'string' ? raw.language : pageLanguage());
  const fail = (reason: Key, key = ''): never => {
    throw new Error(`wifi-tree-card: ${t(reason, { key })}`);
  };
  if (!isMapping(input)) fail('config_mapping');

  const limits = raw.thresholds ?? {};
  if (!isMapping(limits)) return fail('config_thresholds', 'thresholds');
  const signal = (key: 'good' | 'weak'): number =>
    numberWithin(
      limits[key],
      DEFAULT_THRESHOLDS[key],
      (value) => value >= -120 && value <= -1,
      () => fail('config_signal', `thresholds.${key}`),
    );
  const thresholds: Thresholds = {
    good: signal('good'),
    weak: signal('weak'),
    slow_uplink: numberWithin(
      limits.slow_uplink,
      DEFAULT_THRESHOLDS.slow_uplink,
      (value) => value > 0,
      () => fail('config_positive', 'thresholds.slow_uplink'),
    ),
  };
  if (thresholds.weak >= thresholds.good) fail('config_order');

  const option = (
    key: 'show_offline' | 'show_wifi_standard' | 'group_by_connection' | 'report_wifi_repeaters',
    fallback: boolean,
  ): boolean => flag(raw[key], fallback, () => fail('config_boolean', key));
  const config: CardConfig = {
    show_offline: option('show_offline', true),
    show_wifi_standard: option('show_wifi_standard', false),
    group_by_connection: option('group_by_connection', false),
    sort_by: oneOf(raw.sort_by, SORT_KEYS, 'name', () => fail('config_sort', 'sort_by')),
    report_wifi_repeaters: option('report_wifi_repeaters', true),
    thresholds,
  };
  for (const key of ['entity', 'title', 'language'] as const) {
    const value = text(raw[key], () => fail('config_text', key));
    if (value !== undefined) config[key] = value;
  }
  return config;
}
