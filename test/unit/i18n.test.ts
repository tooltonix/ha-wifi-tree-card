import { describe, expect, it } from 'vitest';
import { languageOf, translate } from '../../src/i18n';
import de from '../../src/i18n/de.json';
import en from '../../src/i18n/en.json';

describe('languages', () => {
  it('I18N-1 has the same keys in English and German', () => {
    expect(Object.keys(de).sort()).toEqual(Object.keys(en).sort());
  });

  it('I18N-1 falls back to English', () => {
    expect(translate('de-CH', 'title')).toBe('WLAN-Mesh');
    expect(translate('fr', 'title')).toBe('Wi-Fi mesh');
    expect(languageOf('fr')).toBe('en');
  });
});
