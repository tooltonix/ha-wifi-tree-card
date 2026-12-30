import type { Link, Rates } from '../model/types';
import { createLocalizer, type Localizer } from '../shared/localizer';
import de from './de.json';
import en from './en.json';

export type Key = keyof typeof en;
export type Texts = Localizer<Key>;

export const localizer = (wanted: string, timeFormat?: string): Texts =>
  createLocalizer<Key>({ en, de }, wanted, timeFormat);

/** Unit names are the same in all languages. */
export function formatRate({ number }: Texts, kbps: number | null): string {
  if (kbps === null) return '–';
  const mbps = kbps / 1000;
  // Also what would be rounded to 1,000 Mbit/s.
  if (mbps >= 999.5) return `${number(mbps / 1000, 1)} Gbit/s`;
  return `${number(mbps, mbps < 10 ? 1 : 0)} Mbit/s`;
}

/** Both directions. The same value twice says nothing more than once. */
export function formatRates(i18n: Texts, [a, b]: Rates): string {
  const both = [formatRate(i18n, a), formatRate(i18n, b)];
  return both[0] === both[1] ? (both[0] as string) : both.join(' / ');
}

export const formatSignal = ({ number }: Texts, signal: number | null): string =>
  signal === null ? '–' : `${number(signal)} dBm`;

/** For example "LAN" or "Wi-Fi 5 GHz". */
export function describeLink({ t, number }: Texts, link: Link | undefined): string {
  if (!link?.medium) return '–';
  if (link.medium === 'lan') return t('lan');
  return link.band === null ? t('wifi') : t('wifi_band', { band: number(Number(link.band)) });
}
