import type { HassDevice, HomeAssistant } from './types';

/** What Home Assistant knows about a device of the mesh. */
export interface DeviceInfo {
  deviceId: string;
  /** Its name in Home Assistant, which can differ from the one in the mesh. */
  name: string | null;
  model: string | null;
  area: string | null;
  /** The entity that says most about it. */
  entity: string | null;
}

/** Entities that are the device itself come before its measured values. */
const DOMAINS = [
  'media_player',
  'light',
  'climate',
  'vacuum',
  'cover',
  'lock',
  'fan',
  'camera',
  'switch',
  'binary_sensor',
  'device_tracker',
  'sensor',
];

const SOURCE = 'fritzmesh';
const MAC = /^[0-9a-f]{2}(?::[0-9a-f]{2}){5}$/i;

export const normalizeMac = (value: string): string | null => {
  const mac = value.trim().replaceAll('-', ':');
  return MAC.test(mac) ? mac.toUpperCase() : null;
};

const addressesOf = ({ connections, identifiers }: HassDevice): string[] =>
  [...(connections ?? []), ...(identifiers ?? [])]
    .filter(([type]) => type === 'mac' || type === SOURCE)
    .map(([, value]) => normalizeMac(String(value)))
    .filter((mac) => mac !== null);

const rank = (entityId: string): number => {
  const place = DOMAINS.indexOf(entityId.slice(0, entityId.indexOf('.')));
  return place < 0 ? DOMAINS.length : place;
};

/** The best entity per device. */
function mainEntities({ entities = {}, states }: HomeAssistant): Map<string, string> {
  const result = new Map<string, string>();
  for (const { entity_id: id, device_id, entity_category, hidden } of Object.values(entities)) {
    if (!device_id || entity_category || hidden || !states[id]) continue;
    const best = result.get(device_id);
    if (best === undefined || rank(id) < rank(best)) result.set(device_id, id);
  }
  return result;
}

/** The devices of Home Assistant by MAC address. */
export function readRegistry(hass: HomeAssistant): Map<string, DeviceInfo> {
  const { devices = {}, areas = {} } = hass;
  const entities = mainEntities(hass);
  const result = new Map<string, DeviceInfo>();
  for (const device of Object.values(devices)) {
    const info: DeviceInfo = {
      deviceId: device.id,
      name: device.name_by_user || device.name || null,
      model: [device.manufacturer, device.model].filter(Boolean).join(' ') || null,
      area: (device.area_id && areas[device.area_id]?.name) || null,
      entity: entities.get(device.id) ?? null,
    };
    for (const mac of addressesOf(device)) {
      const known = result.get(mac);
      // Two integrations can keep a device each. The one with an area says more.
      if (!known || (!known.area && info.area)) result.set(mac, info);
    }
  }
  return result;
}
