import { describe, expect, it } from 'vitest';
import { describeLink, formatRate, formatRates, formatSignal, localizer } from '../../src/i18n';
import de from '../../src/i18n/de.json';
import en from '../../src/i18n/en.json';
import { LAN, link } from '../fixtures/mesh';

const placeholders = (table: Record<string, string>): string[] =>
  Object.entries(table).map(([key, text]) => `${key}: ${text.match(/\{\w+\}/g)?.sort() ?? ''}`);

describe('languages', () => {
  it('I18N-1 has the same keys and placeholders in English and German', () => {
    expect(placeholders(de).sort()).toEqual(placeholders(en).sort());
  });

  it('I18N-1 falls back to English', () => {
    expect(localizer('de-CH').t('title')).toBe('WLAN-Mesh');
    expect(localizer('fr').t('title')).toBe('Wi-Fi mesh');
    expect(localizer('fr').language).toBe('en');
    expect(localizer('not a language').locale).toBe('en');
  });

  it('chooses singular and plural', () => {
    expect(localizer('en').plural('devices', 1)).toBe('1 device');
    expect(localizer('de').plural('devices', 1200)).toBe('1.200 Geräte');
  });

  it('I18N-2 writes a time as set in the profile', () => {
    const noon = new Date(2026, 4, 4, 15, 30).getTime();
    expect(localizer('en', '24').dateTime(noon)).toContain('15:30');
    expect(localizer('de', '12').dateTime(noon)).toContain('03:30');
    expect(localizer('de').dateTime(noon)).toContain('15:30');
  });
});

describe('values', () => {
  const i18n = localizer('en');

  it.each([
    [null, '–'],
    [500, '0.5 Mbit/s'],
    [6_500, '6.5 Mbit/s'],
    [866_700, '867 Mbit/s'],
    [999_499, '999 Mbit/s'],
    [999_600, '1 Gbit/s'],
    [1_000_000, '1 Gbit/s'],
    [2_401_900, '2.4 Gbit/s'],
  ])('ROW-3 writes %s kbit/s as %s', (kbps, text) => {
    expect(formatRate(i18n, kbps)).toBe(text);
  });

  it('DET-1 writes both directions, or one if they are equal', () => {
    expect(formatRates(i18n, [864_700, 780_000])).toBe('865 Mbit/s / 780 Mbit/s');
    expect(formatRates(i18n, [1e6, 1e6])).toBe('1 Gbit/s');
    expect(formatRates(i18n, [null, null])).toBe('–');
  });

  it('ROW-1 names the connection', () => {
    expect(describeLink(i18n, LAN)).toBe('LAN');
    expect(describeLink(localizer('de'), link({ band: '2.4' }))).toBe('WLAN 2,4 GHz');
    expect(describeLink(i18n, link({ band: null }))).toBe('Wi-Fi');
    expect(describeLink(i18n, undefined)).toBe('–');
    expect(formatSignal(i18n, -58)).toBe('-58 dBm');
    expect(formatSignal(i18n, null)).toBe('–');
  });
});
