import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { HomeAssistant } from '../../src/ha/types';
import type { Mesh, MeshNode } from '../../src/model/types';
import { FritzMeshSource, parseMesh } from '../../src/sources/fritzmesh';
import { createSource } from '../../src/sources/source';
import { SENSOR, sensor, topology, unavailable } from '../fixtures/home';

const read = (attributes: Record<string, unknown>): Mesh => parseMesh(attributes) as Mesh;
const byName = (mesh: Mesh, name: string): MeshNode =>
  mesh.nodes.find((node) => node.name === name) as MeshNode;
const nodes = (...mesh_nodes: unknown[]) => ({ mesh_nodes, unassigned_clients: [] });
const box = (clients: unknown[] = []) => ({ uid: 'n-1', name: 'Box', role: 'master', clients });
const client = (changes: object = {}) => ({
  name: 'Phone',
  mac: '02:00:00:00:00:99',
  connection_type: 'WLAN',
  connection_state: 'CONNECTED',
  interface_name: 'AP:5G:0',
  max_rx_kbps: 866_000,
  max_tx_kbps: 780_000,
  ...changes,
});

describe('topology sensor of FRITZ! Mesh', () => {
  const home = read({ ...topology() });

  it('SRC-1 reads box, repeaters, switches and devices with their parents', () => {
    expect(byName(home, 'FRITZ!Box')).toMatchObject({
      id: '02:00:00:00:00:07',
      kind: 'box',
      parent: null,
      online: true,
      model: 'FRITZ!Box 7590 AX',
    });
    expect(byName(home, 'Attic repeater')).toMatchObject({
      kind: 'repeater',
      parent: byName(home, 'Library repeater').id,
      firmware: '7.59',
    });
    expect(byName(home, 'Workshop switch').kind).toBe('switch');
    expect(byName(home, 'Television').parent).toBe(byName(home, 'Workshop switch').id);
  });

  it('ROW-1 reads band, rate and signal of a device', () => {
    expect(byName(home, 'Phone green').links).toEqual([
      {
        medium: 'wifi',
        band: '5',
        standard: 'Wi-Fi 6',
        rates: [864_700, 780_000],
        current: [null, null],
        signal: -58,
        guest: true,
      },
    ]);
    expect(byName(home, 'Home server').links[0]).toMatchObject({
      medium: 'lan',
      band: null,
      signal: null,
    });
  });

  it('DET-2 reads all active connections of a repeater, best first', () => {
    expect(byName(home, 'Library repeater').links.map(({ band }) => band)).toEqual(['5', '2.4']);
  });

  it('ROW-3 treats 0 as not reported', () => {
    const mesh = read(nodes(box([client({ max_rx_kbps: 0, max_tx_kbps: 0, signal_strength: 0 })])));
    expect(byName(mesh, 'Phone').links[0]).toMatchObject({ rates: [null, null], signal: null });
  });

  it('TREE-4 leaves unassigned devices without parent and state', () => {
    expect(byName(home, 'Old phone')).toMatchObject({ parent: null, online: null, links: [] });
  });

  it('takes the band from the name of the interface if it is missing', () => {
    const bandOf = (interface_name: unknown): unknown =>
      byName(read(nodes(box([client({ interface_name })]))), 'Phone').links[0]?.band;
    expect(['AP:2G:0', 'AP:5G:1', 'AP:6G:0', 'wlan0', 7].map(bandOf)).toEqual([
      '2.4',
      '5',
      '6',
      null,
      null,
    ]);
  });

  it('ROW-9 marks Wi-Fi devices in the guest network', () => {
    const linkOf = (changes: object) =>
      byName(read(nodes(box([client(changes)]))), 'Phone').links[0];
    const guestOf = (interface_name: unknown) => linkOf({ interface_name })?.guest;
    expect(['AP_GUEST:2G:0', 'ap_guest:2g:0', 'AP:5G:0', '', undefined, 7].map(guestOf)).toEqual([
      true,
      true,
      false,
      false,
      false,
      false,
    ]);
    expect(linkOf({ connection_type: 'LAN', interface_name: 'AP_GUEST:2G:0' })?.guest).toBe(false);
    expect(linkOf({ interface_name: 'AP_GUEST:5G:0' })?.band).toBe('5');
  });

  it('falls back to the last known connection of an offline repeater', () => {
    expect(byName(home, 'Garden repeater')).toMatchObject({
      online: false,
      links: [{ medium: 'wifi', band: '5', rates: [null, null] }],
    });
  });

  it('TREE-6 lists a device with a stale second connection once', () => {
    const stale = client({ connection_state: 'DISCONNECTED', connection_type: 'LAN' });
    const other = { uid: 'n-2', name: 'Repeater', role: 'slave', parent_uid: 'n-1' };
    for (const [first, second] of [
      [client(), stale],
      [stale, client()],
    ]) {
      const mesh = read(nodes(box([first]), { ...other, clients: [second] }));
      const phones = mesh.nodes.filter(({ name }) => name === 'Phone');
      expect(phones).toHaveLength(1);
      expect(phones[0]).toMatchObject({ online: true, links: [{ medium: 'wifi' }] });
    }
  });

  it('TREE-6 prefers a cable, then the faster connection', () => {
    const twice = (a: object, b: object): MeshNode =>
      byName(read(nodes(box([client(a), client(b)]))), 'Phone');
    expect(twice({}, { connection_type: 'LAN', max_rx_kbps: 1000 }).links[0]?.medium).toBe('lan');
    expect(twice({ max_rx_kbps: 100 }, {}).links[0]?.rates[0]).toBe(866_000);
    expect(twice({ connection_type: '' }, { connection_type: '' }).links).toEqual([]);
  });

  it('TREE-6 does not list a repeater as a device too', () => {
    const mac = '02:00:00:00:00:42';
    const mesh = read(
      nodes(box([client({ mac })]), {
        uid: 'n-2',
        name: 'R',
        role: 'slave',
        mac,
        parent_uid: 'n-1',
      }),
    );
    expect(mesh.nodes.map(({ kind }) => kind)).toEqual(['box', 'repeater']);
  });

  it('TREE-4 TREE-6 keeps the devices of a repeater that is listed twice', () => {
    const twin = { name: 'Repeater', role: 'slave', mac: '02:00:00:00:00:42', parent_uid: 'n-1' };
    const old = {
      ...{ ...twin, uid: 'n-2', parent_link_state: 'DISCONNECTED', parent_link_type: 'WLAN' },
      clients: [client()],
    };
    const now = {
      ...{ ...twin, uid: 'n-3', parent_link_state: 'CONNECTED', parent_link_type: 'WLAN' },
      clients: [client({ name: 'Lamp', mac: '02:00:00:00:00:98' })],
    };
    for (const both of [
      [old, now],
      [now, old],
    ]) {
      const mesh = read(nodes(box(), ...both));
      expect(mesh.nodes.map(({ name }) => name).sort()).toEqual([
        'Box',
        'Lamp',
        'Phone',
        'Repeater',
      ]);
      const repeater = byName(mesh, 'Repeater');
      expect(repeater).toMatchObject({ online: true, parent: 'n-1' });
      expect(byName(mesh, 'Phone').parent).toBe(repeater.id);
      expect(byName(mesh, 'Lamp').parent).toBe(repeater.id);
    }
  });

  it('SRC-4 keeps devices without a MAC address apart', () => {
    const mesh = read(
      nodes(
        box([
          client({ mac: '', name: 'A', ip: '192.0.2.50' }),
          client({ mac: null, name: 'A', ip: '192.0.2.51' }),
          client({ mac: 'broken', name: '', ip: '192.0.2.52' }),
          client({ mac: '', name: 'No address' }),
          client({ mac: '', name: '', ip: '' }),
          { ...client({ mac: '' }), uid: 'n-9' },
        ]),
      ),
    );
    expect(mesh.nodes.slice(1).map(({ id }) => id)).toEqual([
      'A 192.0.2.50',
      'A 192.0.2.51',
      '192.0.2.52 192.0.2.52',
      'No address',
      'n-9',
    ]);
  });

  it('SRC-4 survives unknown and damaged fields', () => {
    const mesh = read({
      mesh_nodes: [
        null,
        'x',
        [],
        {},
        { uid: 'n-1', name: 'Box', role: 'MASTER', clients: 'none', uplinks: 5 },
        { uid: 'n-1', name: 'Box', role: 'slave' },
        { uid: 'n-2', name: 'New', role: 'satellite', parent_uid: 7, parent_link_type: 'PLC' },
        { uid: 'n-3', name: 'Self', role: 'slave', parent_uid: 'n-3', uplinks: [null, {}] },
      ],
      unassigned_clients: { not: 'a list' },
    });
    expect(mesh.nodes.map(({ name, kind, parent }) => [name, kind, parent])).toEqual([
      ['Box', 'box', null],
      // It is part of the mesh, whatever it is.
      ['New', 'repeater', null],
      ['Self', 'repeater', null],
    ]);
    expect(parseMesh({ mesh_nodes: 'x' })).toBeNull();
    expect(read({ mesh_nodes: [] }).nodes).toEqual([]);
  });

  it('SRC-4 never throws and never repeats an ID', () => {
    const value = fc.oneof(
      fc.constantFrom('n-1', 'LAN', 'WLAN', 'CONNECTED', 'master'),
      fc.anything(),
    );
    const raw = fc.record(
      Object.fromEntries(
        ['uid', 'name', 'mac', 'ip', 'role', 'parent_uid', 'connection_type', 'uplinks'].map(
          (key) => [key, value],
        ),
      ),
      { requiredKeys: [] },
    );
    const mesh = fc.record({
      mesh_nodes: fc.array(
        fc.tuple(raw, fc.array(raw)).map(([node, clients]) => ({ ...node, clients })),
      ),
      unassigned_clients: fc.array(raw),
    });
    fc.assert(
      fc.property(mesh, (attributes) => {
        const ids = read(attributes).nodes.map(({ id }) => id);
        expect(new Set(ids).size).toBe(ids.length);
      }),
    );
  });
});

describe('choice of the sensor', () => {
  const hass = (states: HomeAssistant['states'], more = {}): HomeAssistant => ({ states, ...more });

  it('SRC-1 finds the sensor by its content, whatever its name is', () => {
    const states = {
      'sensor.a': { state: '1', attributes: {} },
      'light.b': sensor(),
      'sensor.my_mesh': sensor(),
      'sensor.z_mesh': sensor(nodes()),
    };
    const state = createSource(() => {}).read(hass(states), undefined);
    expect(state.status).toBe('ready');
    expect(state.mesh?.nodes.length).toBeGreaterThan(20);
  });

  it('SRC-1 uses the chosen sensor', () => {
    const source = new FritzMeshSource();
    const states = { 'sensor.a': sensor(), 'sensor.b': sensor(nodes(box())) };
    expect(source.read(hass(states), 'sensor.b').mesh?.nodes).toHaveLength(1);
    expect(source.read(hass(states), 'sensor.c').status).toBe('no_entity');
    const wrong = { 'sensor.d': { state: '3', attributes: {} } };
    expect(source.read(hass(wrong), 'sensor.d')).toMatchObject({ status: 'no_mesh', mesh: null });
  });

  it('PERF-1 returns the same object until the sensor changes', () => {
    const source = new FritzMeshSource();
    const entity = sensor();
    const first = source.read(hass({ [SENSOR]: entity }), undefined);
    expect(source.read(hass({ [SENSOR]: entity }), undefined)).toBe(first);
    expect(source.read(hass({ [SENSOR]: sensor() }), undefined)).not.toBe(first);
  });

  it('SRC-5 keeps the last mesh while the sensor is unavailable', () => {
    const source = new FritzMeshSource();
    const { mesh } = source.read(hass({ [SENSOR]: sensor() }), undefined);
    const since = '2026-05-04T10:00:00Z';
    expect(source.read(hass({ [SENSOR]: unavailable(since) }), undefined)).toEqual({
      status: 'unavailable',
      mesh,
      since: Date.parse(since),
    });
    // Another attribute changes: the mesh still stays.
    expect(source.read(hass({ [SENSOR]: unavailable() }), undefined)).toEqual({
      status: 'unavailable',
      mesh,
      since: null,
    });
    expect(source.read(hass({ [SENSOR]: sensor() }), undefined).status).toBe('ready');
  });

  it('SRC-5 tells a sensor without data from a missing integration', () => {
    const entities = { [SENSOR]: { entity_id: SENSOR, platform: 'fritzmesh' } };
    const waiting = hass({ [SENSOR]: unavailable() }, { entities });
    expect(new FritzMeshSource().read(waiting, undefined).status).toBe('unavailable');
    expect(new FritzMeshSource().read(hass({}, { entities }), undefined).status).toBe('missing');
    expect(new FritzMeshSource().read(hass({}), undefined).status).toBe('missing');
  });

  it('looks for the sensor again after it was renamed', () => {
    const source = new FritzMeshSource();
    source.read(hass({ [SENSOR]: sensor() }), undefined);
    expect(source.read(hass({ 'sensor.new': sensor() }), undefined).status).toBe('ready');
    expect(
      source.read(hass({ 'sensor.new': { state: '1', attributes: {} } }), undefined).status,
    ).toBe('missing');
  });
});
