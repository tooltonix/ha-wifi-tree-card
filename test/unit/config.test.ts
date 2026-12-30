import { describe, expect, it } from 'vitest';
import { parseConfig } from '../../src/config';

describe('configuration', () => {
  it('needs no option', () => {
    expect(parseConfig({ type: 'custom:wifi-tree-card' })).toEqual({
      show_offline: true,
      show_wifi_standard: false,
      group_by_connection: false,
      sort_by: 'name',
      report_wifi_repeaters: true,
      thresholds: { good: -65, weak: -75, slow_uplink: 150 },
    });
  });

  it('takes all options', () => {
    const config = {
      entity: 'sensor.mesh',
      title: 'Home',
      language: 'de',
      show_offline: false,
      show_wifi_standard: true,
      group_by_connection: true,
      sort_by: 'ip',
      report_wifi_repeaters: false,
      thresholds: { good: -60, weak: -70, slow_uplink: 300 },
    };
    expect(parseConfig({ type: 'custom:wifi-tree-card', ...config })).toEqual(config);
  });

  it('treats empty values from the editor as not set', () => {
    const empty = {
      entity: '',
      title: null,
      show_offline: '',
      show_wifi_standard: null,
      group_by_connection: '',
      sort_by: '',
      thresholds: { good: '' },
    };
    expect(parseConfig(empty)).toEqual(parseConfig({}));
  });

  it.each([
    [null, 'mapping'],
    [['a'], 'mapping'],
    [{ entity: 5 }, '"entity" must be text'],
    [{ show_offline: 'yes' }, '"show_offline" must be true or false'],
    [{ show_wifi_standard: 1 }, '"show_wifi_standard" must be true or false'],
    [{ group_by_connection: 'true' }, '"group_by_connection" must be true or false'],
    [{ sort_by: 'mac' }, '"sort_by" must be "name" or "ip"'],
    [{ sort_by: 'IP' }, '"sort_by" must be "name" or "ip"'],
    [{ sort_by: true }, '"sort_by" must be "name" or "ip"'],
    [{ thresholds: [] }, '"thresholds" must be a mapping'],
    [{ thresholds: { good: 5 } }, '"thresholds.good" must be a number between'],
    [{ thresholds: { weak: '-70' } }, '"thresholds.weak" must be a number between'],
    [{ thresholds: { slow_uplink: 0 } }, '"thresholds.slow_uplink" must be a number greater'],
    [{ thresholds: { weak: -60 } }, 'lower than'],
  ])('rejects %j', (config, message) => {
    expect(() => parseConfig(config)).toThrow(message as string);
  });

  it('takes sorting by name', () => {
    expect(parseConfig({ sort_by: 'name' }).sort_by).toBe('name');
  });

  it('I18N-1 explains errors in the chosen language', () => {
    expect(() => parseConfig({ language: 'de', entity: 5 })).toThrow('muss Text sein');
  });
});
