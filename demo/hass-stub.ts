/** A fake Home Assistant with an invented home, for development and screenshots. */
import '../src/wifi-tree-card';
import './icons';
import type { HassDevice, HomeAssistant } from '../src/ha/types';
import { SENSOR, sensor, topology } from '../test/fixtures/home';

const params = new URLSearchParams(location.search);
const home = topology();

/** Areas of some devices. The others have none. */
const AREAS: Record<string, string[]> = {
  Library: ['Library repeater', 'Speaker shelf', 'E-reader', 'Reading lamp'],
  Studio: ['Studio repeater', 'Studio display', 'Laptop red'],
  Garden: ['Garden repeater', 'Pond pump', 'Robot mower'],
  Attic: ['Attic repeater', 'Attic camera', 'Weather station'],
  Workshop: ['Workshop switch', 'Game console', 'Television'],
};

const devices: Record<string, HassDevice> = {};
const states: HomeAssistant['states'] = {};
const clients = home.mesh_nodes.flatMap((node) => node.clients);
for (const raw of [...home.mesh_nodes, ...clients]) {
  const [name, mac] = [String(raw.name), String(raw.mac)];
  const id = `device_${mac.replaceAll(':', '')}`;
  devices[id] = {
    id,
    name,
    identifiers: [['fritzmesh', mac]],
    area_id: Object.keys(AREAS).find((area) => AREAS[area]?.includes(name)) ?? null,
  };
  const entity = `binary_sensor.${id}`;
  raw.ha_entity_connected_id = entity;
  states[entity] = { state: 'on', attributes: { device_class: 'connectivity' } };
}
if (params.get('state') !== 'empty') states[SENSOR] = sensor(home);

const language = params.get('lang') ?? 'en';
document.documentElement.dataset.theme = params.get('theme') ?? 'light';
document.documentElement.lang = language;

const card = document.createElement('wifi-tree-card') as HTMLElement & {
  hass: HomeAssistant;
  setConfig(config: unknown): void;
};
const grouped = params.get('view') === 'grouped';
card.setConfig({
  type: 'custom:wifi-tree-card',
  ...(grouped ? { group_by_connection: true, show_wifi_standard: true } : {}),
});
card.hass = {
  states,
  devices,
  entities: { [SENSOR]: { entity_id: SENSOR, platform: 'fritzmesh' } },
  areas: Object.fromEntries(Object.keys(AREAS).map((name) => [name, { name }])),
  user: { is_admin: true },
  locale: { language },
};
const frame = document.getElementById('frame') as HTMLElement;
const width = Number(params.get('width'));
if (width > 0) frame.style.maxWidth = `${width}px`;
frame.append(card);
card.addEventListener('hass-more-info', (event) => console.log((event as CustomEvent).detail));
