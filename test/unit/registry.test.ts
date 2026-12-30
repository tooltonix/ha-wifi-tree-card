import { describe, expect, it } from 'vitest';
import { normalizeMac, readRegistry } from '../../src/ha/registry';
import type { HassDevice, HomeAssistant } from '../../src/ha/types';

const MAC = '02:00:00:00:00:AB';
const device = (id: string, changes: Partial<HassDevice> = {}): HassDevice => ({
  id,
  identifiers: [],
  connections: [['mac', MAC.toLowerCase()]],
  ...changes,
});
const hass = (changes: Partial<HomeAssistant>): HomeAssistant => ({ states: {}, ...changes });

describe('devices of Home Assistant', () => {
  it('finds a device by its MAC address and by FRITZ! Mesh', () => {
    const areas = { den: { name: 'Den' } };
    const info = {
      name: 'Mine',
      name_by_user: 'My phone',
      manufacturer: 'Acme',
      model: 'One',
      area_id: 'den',
    };
    const byMac = readRegistry(hass({ devices: { d: device('d', info) }, areas }));
    expect(byMac.get(MAC)).toEqual({
      deviceId: 'd',
      name: 'My phone',
      model: 'Acme One',
      area: 'Den',
      entity: null,
    });
    const identifiers: [string, string][] = [
      ['fritzmesh', MAC],
      ['other', '02:00:00:00:00:CD'],
    ];
    const other = device('e', { identifiers, connections: [], area_id: 'gone' });
    const found = readRegistry(hass({ devices: { e: other }, areas }));
    expect([...found.keys()]).toEqual([MAC]);
    expect(found.get(MAC)).toMatchObject({ name: null, model: null, area: null });
  });

  it('prefers the device with an area if there are two', () => {
    const areas = { den: { name: 'Den' } };
    const devices = { a: device('a'), b: device('b', { area_id: 'den' }), c: device('c') };
    expect(readRegistry(hass({ devices, areas })).get(MAC)?.deviceId).toBe('b');
  });

  it('DET-1 chooses the entity that says most about a device', () => {
    const states = Object.fromEntries(
      ['sensor.a', 'light.b', 'switch.c', 'x.d', 'light.hidden', 'light.config'].map((id) => [
        id,
        { state: 'on', attributes: {} },
      ]),
    );
    const entities = Object.fromEntries(
      [...Object.keys(states), 'light.gone', 'light.other'].map((entity_id) => [
        entity_id,
        {
          entity_id,
          device_id: entity_id === 'light.other' ? null : 'd',
          hidden: entity_id === 'light.hidden',
          entity_category: entity_id === 'light.config' ? 'config' : null,
        },
      ]),
    );
    const found = readRegistry(hass({ devices: { d: device('d') }, states, entities }));
    expect(found.get(MAC)?.entity).toBe('light.b');
  });

  it('works without a registry', () => {
    expect(readRegistry(hass({})).size).toBe(0);
    const bare = { id: 'd' } as unknown as HassDevice;
    expect(readRegistry(hass({ devices: { d: bare } })).size).toBe(0);
  });

  it('writes MAC addresses in one way', () => {
    expect(normalizeMac('02-00-00-00-00-ab')).toBe(MAC);
    expect(normalizeMac('nothing')).toBeNull();
  });
});
