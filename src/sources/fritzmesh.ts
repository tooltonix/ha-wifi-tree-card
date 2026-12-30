import { normalizeMac } from '../ha/registry';
import type { HassEntity, HomeAssistant } from '../ha/types';
import { slower } from '../model/quality';
import type { Band, Link, Medium, Mesh, MeshNode, NodeKind, Rates } from '../model/types';
import type { MeshSource, SourceState } from './source';

/** Topology sensor of https://github.com/werthdavid/homeassistant-fritzmesh, see architecture.md. */
const PLATFORM = 'fritzmesh';

type Raw = Record<string, unknown>;

const KINDS: Record<string, NodeKind> = { master: 'box', switch: 'switch' };
const MEDIA: Record<string, Medium> = { LAN: 'lan', WLAN: 'wifi' };

const isRecord = (value: unknown): value is Raw =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const records = (value: unknown): Raw[] => (Array.isArray(value) ? value.filter(isRecord) : []);
const text = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
const upper = (value: unknown): string => (text(value) ?? '').toUpperCase();

/** 0 means that the box did not report a rate. */
const rate = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;
const rates = (raw: Raw, prefix: string): Rates => [
  rate(raw[`${prefix}_rx_kbps`]),
  rate(raw[`${prefix}_tx_kbps`]),
];

/** A received signal in dBm is always below 0. */
const signal = (value: unknown): number | null =>
  typeof value === 'number' && value < 0 && value > -128 ? Math.round(value) : null;

const online = (value: unknown): boolean | null => {
  const state = upper(value);
  return state === 'CONNECTED' ? true : state === 'DISCONNECTED' ? false : null;
};

function band(value: unknown, interfaceName: unknown): Band | null {
  if (value === '2.4' || value === '5' || value === '6') return value;
  // For example "AP:5G:0".
  const digit = /(?:^|:)([256])G(?::|$)/.exec(upper(interfaceName))?.[1];
  return digit === '2' ? '2.4' : digit === '5' || digit === '6' ? digit : null;
}

function link(raw: Raw, type: unknown, interfaceName: unknown, prefix = ''): Link | null {
  const medium = MEDIA[upper(type)] ?? null;
  if (!medium) return null;
  const wifi = medium === 'wifi';
  return {
    medium,
    band: wifi ? band(raw.wifi_band, interfaceName) : null,
    standard: wifi ? text(raw.wifi_standard) : null,
    rates: rates(raw, `${prefix}max`),
    current: rates(raw, `${prefix}cur`),
    signal: wifi ? signal(raw.signal_strength) : null,
    guest: wifi && isGuest(interfaceName),
  };
}

/** For example "AP_GUEST:5G:0". Devices by cable in the guest network have no such mark. */
const isGuest = (interfaceName: unknown): boolean => upper(interfaceName).includes('GUEST');

const present = <T>(items: (T | null)[]): T[] => items.filter((item) => item !== null);

/** The address identifies a device. Without one, `uid` or name and IP address have to do. */
function identify(raw: Raw): Pick<MeshNode, 'id' | 'name' | 'mac' | 'ip'> | null {
  const mac = normalizeMac(text(raw.mac) ?? '');
  const ip = text(raw.ip);
  const name = text(raw.name) ?? mac ?? ip ?? text(raw.uid);
  if (!name) return null;
  return { id: mac ?? text(raw.uid) ?? `${name} ${ip ?? ''}`.trim(), name, mac, ip };
}

function readNode(raw: Raw): MeshNode | null {
  const identity = identify(raw);
  if (!identity) return null;
  // Usually `slave`. A mesh node with an unknown role is still no ordinary device.
  const kind = KINDS[(text(raw.role) ?? '').toLowerCase()] ?? 'repeater';
  const uplinks = present(
    records(raw.uplinks).map((uplink) => link(uplink, uplink.link_type, uplink.interface_name)),
  );
  const last = link(raw, raw.parent_link_type, raw.parent_interface_name, 'parent_');
  return {
    ...identity,
    kind,
    parent: null,
    // The mesh is only there if the box answered.
    online: kind === 'box' ? true : online(raw.parent_link_state),
    links: kind === 'box' ? [] : uplinks.length > 0 ? uplinks : present([last]),
    model: text(raw.model),
    firmware: text(raw.firmware),
    entity: null,
  };
}

function readClient(raw: Raw, parent: string | null): MeshNode | null {
  const identity = identify(raw);
  if (!identity) return null;
  return {
    ...identity,
    kind: 'device',
    parent,
    online: parent === null ? null : online(raw.connection_state),
    links: present([link(raw, raw.connection_type, raw.interface_name)]),
    model: null,
    firmware: null,
    entity: text(raw.ha_entity_connected_id) ?? text(raw.ha_entity_id),
  };
}

/** A stale connection to another repeater can stay in the list next to the real one. */
function isBetter(a: MeshNode, b: MeshNode): boolean {
  const score = ({ online, parent, links }: MeshNode): number[] => [
    online === true ? 1 : 0,
    parent === null ? 0 : 1,
    links[0]?.medium === 'lan' ? 1 : 0,
    (links[0] && slower(links[0].rates)) ?? 0,
  ];
  const [first, second] = [score(a), score(b)];
  const at = first.findIndex((value, index) => value !== second[index]);
  return at >= 0 && (first[at] as number) > (second[at] as number);
}

/** Null if the attributes contain no mesh. */
export function parseMesh(attributes: Record<string, unknown>): Mesh | null {
  if (!Array.isArray(attributes.mesh_nodes)) return null;
  const nodes = new Map<string, MeshNode>();
  const byUid = new Map<string, string>();
  const raws = records(attributes.mesh_nodes).flatMap((raw) => {
    const node = readNode(raw);
    if (!node) return [];
    // An old entry can stay next to the current one. The devices of both belong to it.
    const known = nodes.get(node.id);
    if (!known || (known.kind !== 'box' && isBetter(node, known))) nodes.set(node.id, node);
    const uid = text(raw.uid);
    if (uid) byUid.set(uid, node.id);
    return [{ raw, node }];
  });

  const devices = new Map<string, MeshNode>();
  const add = (raw: Raw, parent: string | null): void => {
    const device = readClient(raw, parent);
    if (!device || nodes.has(device.id)) return;
    const known = devices.get(device.id);
    if (!known || isBetter(device, known)) devices.set(device.id, device);
  };
  for (const { raw, node } of raws) {
    const parent = byUid.get(text(raw.parent_uid) ?? '') ?? null;
    if (parent !== node.id) node.parent = parent;
    for (const client of records(raw.clients)) add(client, node.id);
  }
  for (const client of records(attributes.unassigned_clients)) add(client, null);
  return { nodes: [...nodes.values(), ...devices.values()] };
}

const hasMesh = (entity: HassEntity | undefined): boolean =>
  Array.isArray(entity?.attributes.mesh_nodes) &&
  Array.isArray(entity.attributes.unassigned_clients);

export class FritzMeshSource implements MeshSource {
  private entityId: string | undefined;
  private entity: HassEntity | undefined;
  private state: SourceState = { status: 'missing', mesh: null, since: null };

  read(hass: HomeAssistant, chosen: string | undefined): SourceState {
    const id = chosen ?? this.detect(hass);
    const entity = id === undefined ? undefined : hass.states[id];
    if (id !== this.entityId) this.state = { status: 'missing', mesh: null, since: null };
    else if (entity !== undefined && entity === this.entity) return this.state;
    this.entityId = id;
    this.entity = entity;
    this.state = this.next(hass, chosen, entity);
    return this.state;
  }

  /** An unavailable sensor has lost its attributes, so the one found before stays. */
  private detect({ states }: HomeAssistant): string | undefined {
    if (this.entityId !== undefined && states[this.entityId]) {
      const { state } = states[this.entityId] as HassEntity;
      if (state === 'unavailable' || hasMesh(states[this.entityId])) return this.entityId;
    }
    return Object.keys(states)
      .filter((id) => id.startsWith('sensor.') && hasMesh(states[id]))
      .sort()[0];
  }

  private next(
    hass: HomeAssistant,
    chosen: string | undefined,
    entity: HassEntity | undefined,
  ): SourceState {
    const without = (status: SourceState['status']): SourceState => ({
      status,
      mesh: null,
      since: null,
    });
    if (!entity) {
      if (chosen !== undefined) return without('no_entity');
      return without(this.isWaiting(hass) ? 'unavailable' : 'missing');
    }
    const mesh = parseMesh(entity.attributes);
    if (mesh) return { status: 'ready', mesh, since: null };
    if (entity.state !== 'unavailable') return without('no_mesh');
    const since = Date.parse(entity.last_changed ?? '');
    return {
      status: 'unavailable',
      mesh: this.state.mesh,
      since: Number.isNaN(since) ? null : since,
    };
  }

  /** The integration is there, but none of its sensors has data. */
  private isWaiting({ entities = {}, states }: HomeAssistant): boolean {
    return Object.values(entities).some(
      ({ entity_id: id, platform }) =>
        platform === PLATFORM && id.startsWith('sensor.') && states[id]?.state === 'unavailable',
    );
  }
}
