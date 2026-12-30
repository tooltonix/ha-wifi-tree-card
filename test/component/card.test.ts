import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { HomeAssistant } from '../../src/ha/types';
import { WifiTreeCard } from '../../src/wifi-tree-card';
import { SENSOR, sensor, type Topology, topology, unavailable } from '../fixtures/home';

const NOW = Date.parse('2026-01-15T14:00:00Z');
const EVIL = '<img src=x onerror=alert(1)>';

let card: WifiTreeCard;

function fakeHass(change: (home: Topology) => void = () => {}, more: Partial<HomeAssistant> = {}) {
  const home = topology();
  change(home);
  const hass: HomeAssistant = {
    states: {
      [SENSOR]: sensor(home),
      'binary_sensor.mower': { state: 'on', attributes: {} },
    },
    devices: {
      d1: { id: 'd1', identifiers: [['fritzmesh', '02:00:00:00:00:0A']], area_id: 'garden' },
    },
    entities: { 'binary_sensor.mower': { entity_id: 'binary_sensor.mower', device_id: 'd1' } },
    areas: { garden: { name: 'Garden' } },
    user: { is_admin: false },
    language: 'en',
    ...more,
  };
  return hass;
}

async function settle(): Promise<void> {
  for (let i = 0; i < 4; i++) {
    await vi.advanceTimersByTimeAsync(0);
    await card.updateComplete;
  }
}

async function mount(hass = fakeHass(), config = {}): Promise<ShadowRoot> {
  card = document.createElement('wifi-tree-card') as WifiTreeCard;
  card.setConfig(config);
  card.hass = hass;
  document.body.append(card);
  await settle();
  return card.shadowRoot as ShadowRoot;
}

/** New data from the sensor. */
async function update(change: (home: Topology) => void): Promise<void> {
  const home = topology();
  change(home);
  const hass = card.hass as HomeAssistant;
  card.hass = { ...hass, states: { ...hass.states, [SENSOR]: sensor(home) } };
  await settle();
}

const query = <T extends Element = HTMLElement>(selector: string): T | null =>
  card.shadowRoot?.querySelector<T>(selector) ?? null;
const all = (selector: string): HTMLElement[] => [
  ...(card.shadowRoot?.querySelectorAll<HTMLElement>(selector) ?? []),
];
const text = (element: Element | null | undefined): string =>
  element?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
const content = (): string => text(card.shadowRoot?.querySelector('ha-card'));
const labels = (selector = '.row'): string[] => all(`${selector} .label`).map(text);
const row = (name: string): HTMLElement =>
  all('.row').find((element) => text(element.querySelector('.label')) === name) as HTMLElement;
const press = async (target: string | HTMLElement | null | undefined) => {
  (typeof target === 'string' ? query(target) : target)?.click();
  await settle();
};
const collapse = (name: string) => press(row(name).querySelector<HTMLElement>('button.chevron'));
const focused = () => card.shadowRoot?.activeElement?.getAttribute('data-focus');
const focusedRow = () => text(card.shadowRoot?.activeElement?.querySelector('.label'));
const type = async (value: string) => {
  const input = query('input') as HTMLInputElement;
  input.value = value;
  input.dispatchEvent(new InputEvent('input'));
  await settle();
};
const key = async (target: Element | null, name: string) => {
  target?.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
  );
  await settle();
};
const panel = (name = 'filters') => query(`dialog.${name}`) as HTMLDialogElement;
const openDetails = async (name: string): Promise<HTMLDialogElement> => {
  await press(row(name).querySelector<HTMLElement>('.main'));
  return query('dialog.details') as HTMLDialogElement;
};
const action = (dialog: HTMLElement, label: string): HTMLButtonElement | undefined =>
  [...dialog.querySelectorAll('button')].find((button) => text(button).includes(label));
const problems = () => all('.problem').map(text);

const client = (home: Topology, name: string): Record<string, unknown> =>
  home.mesh_nodes.flatMap(({ clients }) => clients).find((raw) => raw.name === name) as Record<
    string,
    unknown
  >;
const meshNode = (home: Topology, name: string) =>
  home.mesh_nodes.find((node) => node.name === name) as Topology['mesh_nodes'][number];
/** Nothing is offline, slow, far away or connected by radio that should not be. */
const healthy = (home: Topology) => {
  home.mesh_nodes = home.mesh_nodes.filter(({ name }) => /Box|Workshop/.test(name));
};

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'],
  });
  vi.setSystemTime(NOW);
});
afterEach(() => {
  card.remove();
  localStorage.clear();
  document.body.style.width = '';
  vi.useRealTimers();
});

describe('list', () => {
  it('SAFE-2 renders device names as text', async () => {
    const root = await mount(
      fakeHass((home) => {
        client(home, 'Tablet blue').name = EVIL;
        meshNode(home, 'Studio repeater').name = EVIL;
      }),
    );
    expect(root.querySelector('img')).toBeNull();
    expect(labels().filter((name) => name === EVIL)).toHaveLength(2);
  });

  it('LAY-1 TREE-1 TREE-2 TREE-4 nests repeaters, switches and devices', async () => {
    const root = await mount();
    const top = [...root.querySelectorAll('.tree > li > ul > li > .row .label')].map(text);
    expect(top).toEqual([
      'Garden repeater',
      'Library repeater',
      'Studio repeater',
      'Workshop switch',
      ...['Door bell', 'Home server', 'Laptop grey', 'Network printer', 'Phone green'],
      'Tablet blue',
    ]);
    // A repeater behind a repeater, with its own devices.
    const deep = root.querySelectorAll('.tree > li > ul > li > ul > li > ul > li .label');
    expect([...deep].map(text)).toEqual(['Attic camera', 'Weather station']);
    expect(text(root.querySelector('section'))).toContain('No connection reported');
    expect(labels('section')).toEqual(['Guest tablet', 'Old phone']);
    expect(text(query('.time'))).toBe('19 of 24 devices connected');
  });

  it('ROW-1 ROW-2 ROW-3 shows connection, rate, signal and number of devices', async () => {
    await mount();
    expect(text(row('Robot mower'))).toContain('Wi-Fi 2.4 GHz');
    expect(text(row('Robot mower'))).toContain('Mbit/s');
    expect(text(row('Robot mower').querySelector('.signal'))).toBe('-82 dBm');
    expect(row('Robot mower').querySelectorAll('.bars .on')).toHaveLength(1);
    expect(text(row('Home server'))).toContain('LAN');
    expect(row('Home server').querySelector('.link')).toBeNull();
    const icon = (name: string) =>
      (row(name).querySelector('.icon ha-icon') as HTMLElement & { icon: string }).icon;
    expect([icon('Robot mower'), icon('Home server')]).toEqual(['mdi:wifi', 'mdi:ethernet']);
    // Only what belongs to the mesh has its symbol.
    expect([icon('Studio repeater'), icon('Workshop switch')]).toEqual([
      'mdi:access-point-network',
      'mdi:switch',
    ]);
    expect(text(row('Studio repeater'))).toContain('Mesh repeater. ');
    expect(text(row('Library repeater'))).toMatch(/Wi-Fi 5 GHz.*867 Mbit\/s.*4 devices/);
    expect(row('Library repeater').querySelector('.link')).toBeNull();
    expect(text(row('Studio repeater'))).toMatch(/LAN.*1 Gbit\/s.*3 devices/);
    await update((home) => {
      Object.assign(client(home, 'Robot mower'), {
        ...{ signal_strength: null, max_rx_kbps: 0, max_tx_kbps: 0, wifi_band: null },
        interface_name: 'AP',
      });
    });
    expect(text(row('Robot mower'))).toMatch(/Wi-Fi Data rate – Signal –/);
    expect(text(row('Robot mower'))).not.toMatch(/\b0\b/);
  });

  it('ROW-4 dims what is offline and warns only about repeaters', async () => {
    await mount();
    for (const name of ['Laptop grey', 'Garden repeater']) {
      expect(row(name).classList).toContain('dim');
      expect(text(row(name))).toContain('Offline');
    }
    expect(row('Laptop grey').querySelector('.warning')).toBeNull();
    expect(row('Garden repeater').querySelector('.warning')).not.toBeNull();
    expect(text(row('Garden repeater').querySelector('.name'))).toBe('Offline. Garden repeater');
  });

  it('ROW-8 shows the Wi-Fi standard of devices if wanted', async () => {
    await mount(fakeHass(), { show_wifi_standard: true });
    expect(text(row('Tablet blue'))).toContain('Wi-Fi 5 GHz up to Wi-Fi 6 Data rate 961 Mbit/s');
    // Not known for a cable, a repeater or something offline.
    for (const name of ['Home server', 'Library repeater', 'Laptop grey']) {
      expect(text(row(name))).not.toContain('up to');
    }
    card.setConfig({});
    await settle();
    expect(text(row('Tablet blue'))).not.toContain('up to');
  });

  it('ROW-9 A11Y-12 marks a device in the guest network with an icon and a word', async () => {
    await mount();
    expect(all('.guest').map(text)).toEqual(['Guest']);
    expect(text(row('Phone green'))).toContain('Guest');
    expect(query('.guest ha-icon')?.getAttribute('aria-hidden')).toBe('true');
    expect(text(await openDetails('Phone green'))).toContain('Network Guest network');
    await update((home) => {
      client(home, 'Phone green').connection_state = 'DISCONNECTED';
    });
    expect(all('.guest')).toEqual([]);
  });

  it('TREE-7 A11Y-18 groups devices by connection in nested lists', async () => {
    const root = await mount(fakeHass(), { group_by_connection: true });
    const names = (selector: string) => all(selector).map((element) => text(element));
    const top = '.tree > li > ul > ';
    expect(names(`${top}.group > .group-name`)).toEqual([
      'LAN',
      'Wi-Fi 2.4 GHz',
      'Wi-Fi 5 GHz',
      'Offline',
    ]);
    expect(names(`${top}.group > ul > li .label`)).toEqual([
      'Home server',
      'Network printer',
      'Door bell',
      'Phone green',
      'Tablet blue',
      'Laptop grey',
    ]);
    // Repeaters and switches stay first, and nothing without a connection is grouped.
    expect(text(root.querySelector(`${top}li .label`))).toBe('Garden repeater');
    expect(all('section .group')).toEqual([]);
    expect(labels()).toHaveLength(25);
    // The name of the group replaces the connection, but not for screen readers.
    const connection = row('Door bell').querySelector('.meta > .sr:not(:first-child)');
    expect(text(connection)).toBe('Connection Wi-Fi 2.4 GHz');
  });

  it('TREE-7 FIND-3 shows only the groups that the filters leave', async () => {
    await mount(fakeHass(), { group_by_connection: true });
    await press('[data-focus="f:band_6"]');
    expect(all('.group-name').map(text)).toEqual(['Wi-Fi 6 GHz']);
    expect(labels()).toEqual(['FRITZ!Box', 'Studio repeater', 'Laptop red']);
  });

  it('TREE-8 sorts by IP address and shows it', async () => {
    await mount(
      fakeHass((home) => {
        client(home, 'Door bell').ip = '192.0.2.9';
      }),
      { sort_by: 'ip' },
    );
    const devices = labels().slice(-9, -2);
    expect(devices[0]).toBe('Television');
    expect(devices.slice(1, 4)).toEqual(['Door bell', 'Home server', 'Network printer']);
    expect(text(row('Door bell'))).toContain('IP address 192.0.2.9');
    // Without a connection too, because the address explains the place in the list.
    expect(text(row('Laptop grey'))).toContain('IP address 192.0.2.16');
    expect(text(row('FRITZ!Box'))).toContain('IP address 192.0.2.17');
    card.setConfig({});
    await settle();
    expect(text(row('Door bell'))).not.toContain('192.0.2.9');
  });

  it('ROW-6 colours the bars by the signal', async () => {
    await mount();
    const colours = ['Attic camera', 'Door bell', 'Tablet blue'].map((name) => {
      const bar = row(name).querySelector('.bars i.on') as HTMLElement;
      return getComputedStyle(bar).backgroundColor;
    });
    expect(new Set(colours).size).toBe(3);
  });

  it('TREE-3 A11Y-1 collapses a branch and keeps the focus', async () => {
    await mount();
    const button = row('Studio repeater').querySelector('.chevron') as HTMLButtonElement;
    expect(button.getAttribute('aria-label')).toBe('Collapse Studio repeater');
    button.focus();
    await press(button);
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(card.shadowRoot?.activeElement).toBe(button);
    expect(labels()).not.toContain('Robot mower');
    await press(button);
    expect(labels()).toContain('Robot mower');
  });

  it('LAY-1 stays readable at 320 px with nine levels', async () => {
    document.body.style.width = '320px';
    await mount(
      fakeHass((home) => {
        const [box, repeater] = home.mesh_nodes as [Topology['mesh_nodes'][0], object];
        home.unassigned_clients = [];
        home.mesh_nodes = [
          { ...box, clients: [] },
          ...[2, 3, 4, 5, 6, 7, 8, 9].map((n) => ({
            ...(structuredClone(repeater) as Topology['mesh_nodes'][0]),
            uid: `n-${n}`,
            parent_uid: `n-${n - 1}`,
            mac: `02:00:00:00:01:0${n}`,
            name: `Greenhouse repeater number ${n}`,
            clients: [],
          })),
        ];
      }),
    );
    expect(all('.row')).toHaveLength(9);
    for (const element of all('.row')) {
      expect(element.querySelector('.label')?.getBoundingClientRect().width).toBeGreaterThan(60);
      expect(element.getBoundingClientRect().right).toBeLessThanOrEqual(320);
    }
    // The indent stops after four levels. Screen readers hear how deep it is.
    expect(all('.row').map((element) => /Level \d/.exec(text(element))?.[0])).toEqual([
      ...Array(5).fill(undefined),
      ...['Level 5', 'Level 6', 'Level 7', 'Level 8'],
    ]);
    expect(card.scrollWidth).toBeLessThanOrEqual(320);
  });

  it('A11Y-2 has touch targets of at least 44 px and no scrolling at 320 px', async () => {
    document.body.style.width = '320px';
    await mount();
    const check = () => {
      let checked = 0;
      for (const button of all('button, select, input')) {
        if (button.closest('dialog:not([open])')) continue;
        const box = button.getBoundingClientRect();
        expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
        checked++;
      }
      return checked;
    };
    expect(check()).toBeGreaterThan(all('.row').length);
    for (const name of ['problems', 'filters']) {
      await press(`.open-${name}`);
      await press(`dialog.${name} .problem`);
      expect(panel(name).open).toBe(true);
      check();
      expect(panel(name).querySelector('.body')?.scrollWidth).toBeLessThanOrEqual(
        panel(name).clientWidth,
      );
      panel(name).close();
    }
    const dialog = await openDetails('FRITZ!Box');
    expect(dialog.open).toBe(true);
    check();
    expect(card.scrollWidth).toBeLessThanOrEqual(320);
  });
});

describe('details', () => {
  it('ROW-5 DET-1 DET-3 shows a device and leads to its entity', async () => {
    await mount();
    const dialog = await openDetails('Robot mower');
    expect(dialog.open).toBe(true);
    for (const part of [
      ...['Wi-Fi 2.4 GHz', '-82 dBm (poor)', '192.0.2.', '02:00:00:00:00:0A', 'Garden'],
      ...['up to Wi-Fi 4', 'probably too far from Studio repeater'],
    ]) {
      expect(text(dialog)).toContain(part);
    }
    // Only administrators can open the device page.
    expect(action(dialog, 'Device page')).toBeUndefined();
    expect(action(dialog, 'branch')).toBeUndefined();
    const opened = vi.fn();
    card.addEventListener('hass-more-info', (event) => opened((event as CustomEvent).detail));
    await press(action(dialog, 'More info'));
    expect(opened).toHaveBeenCalledWith({ entityId: 'binary_sensor.mower' });
    expect(dialog.open).toBe(false);
  });

  it('DET-1 DET-2 opens the device page and shows a repeater', async () => {
    const hass = fakeHass(() => {}, { user: { is_admin: true } });
    await mount(hass);
    const before = location.href;
    const changed = vi.fn();
    window.addEventListener('location-changed', changed, { once: true });
    await press(action(await openDetails('Robot mower'), 'Device page'));
    const path = location.pathname;
    history.replaceState(null, '', before);
    expect(path).toBe('/config/devices/device/d1');
    expect(changed).toHaveBeenCalled();

    const dialog = await openDetails('Library repeater');
    expect(text(dialog)).toMatch(/Also connected Wi-Fi 2.4 GHz.*Firmware 8.20/);
    await press(action(dialog, 'Collapse branch'));
    expect(dialog.open).toBe(false);
    expect(labels()).not.toContain('E-reader');
    await press(action(await openDetails('Library repeater'), 'Expand branch'));
    expect(labels()).toContain('E-reader');
  });

  it('DET-5 shows the current speed of a connection, and never a sum of speeds as traffic', async () => {
    const hass = fakeHass((home) => {
      const studio = meshNode(home, 'Studio repeater');
      studio.uplinks = [
        {
          link_type: 'LAN',
          interface_name: 'LAN:1',
          max_rx_kbps: 1_000_000,
          max_tx_kbps: 1_000_000,
          cur_rx_kbps: 100_000,
          cur_tx_kbps: 50_000,
        },
      ];
      studio.clients_cur_rx_kbps_total = 5_365_000;
      studio.clients_cur_tx_kbps_total = 5_371_000;
    });
    await mount(hass);
    const details = text(await openDetails('Studio repeater'));
    expect(details).toContain('Current speed 100 Mbit/s / 50 Mbit/s');
    expect(details).not.toMatch(/in use|5[.,]3/i);
  });

  it('DET-1 shows the way as a tree, from the box down to the device', async () => {
    document.body.style.width = '320px';
    await mount();
    const dialog = await openDetails('Robot mower');
    const stops = [...dialog.querySelectorAll('.way li')];
    expect(stops.map((stop) => stop.textContent?.trim())).toEqual([
      'FRITZ!Box',
      'Studio repeater',
      'Robot mower',
    ]);
    const [first, second] = stops.map((stop) => stop.getBoundingClientRect());
    const left = stops.map((stop) => stop.querySelector('ha-icon')?.getBoundingClientRect().left);
    expect(left.map((x) => (x ?? 0) - (left[0] ?? 0))).toEqual([0, 24, 48]);
    expect(second?.top).toBeGreaterThanOrEqual(first?.bottom ?? Number.NaN);
    // Below its name and not beside it, so that long names have room.
    const name = dialog.querySelector('.wide dt')?.getBoundingClientRect();
    expect(first?.top).toBeGreaterThanOrEqual(name?.bottom ?? Number.NaN);
    document.body.style.width = '';
  });

  it('DET-1 shows no way to the box behind a repeater without a connection', async () => {
    await mount(
      fakeHass((home) => {
        meshNode(home, 'Studio repeater').parent_uid = null;
      }),
    );
    expect(text(await openDetails('Robot mower'))).not.toContain('Way to');
  });

  it('A11Y-4 lets the page scroll again if the card leaves it with an open dialog', async () => {
    const { style } = document.documentElement;
    style.overflow = 'clip';
    await mount();
    await openDetails('Old phone');
    expect(style.overflow).toBe('hidden');
    card.remove();
    expect(style.overflow).toBe('clip');
    document.body.append(card);
    await settle();
    await press('.open-filters');
    expect(style.overflow).toBe('hidden');
    card.remove();
    expect(style.overflow).toBe('clip');
    style.overflow = '';
  });

  it('DET-4 links the IP address of a connected device to its web page', async () => {
    await mount();
    const link = (await openDetails('Robot mower')).querySelector('a');
    expect(link?.href).toMatch(/^http:\/\/192\.0\.2\.\d+\/$/);
    expect(link?.target).toBe('_blank');
    expect(link?.rel).toBe('noopener noreferrer');
    await press('.details .close');
    // Offline, so nothing would answer.
    expect((await openDetails('Garden repeater')).querySelector('a')).toBeNull();
  });

  it('DET-1 USE-9 shows devices without a connection or an entity', async () => {
    await mount();
    const dialog = await openDetails('Old phone');
    expect(text(dialog)).toContain('Status No connection reported');
    expect(text(dialog)).not.toContain('Way to');
    expect(action(dialog, 'More info')).toBeUndefined();
    await press('.details .close');
    expect(text(await openDetails('Garden repeater'))).toContain('Status Offline');
  });

  it('A11Y-9 leads back to the row, also if a click does not focus it, as in Safari', async () => {
    await mount();
    expect(focused()).toBeUndefined();
    const dialog = await openDetails('Tablet blue');
    dialog.close();
    await settle();
    expect(focusedRow()).toBe('Tablet blue');
  });

  it('A11Y-9 stays open if it was reopened right after closing', async () => {
    await mount();
    const main = row('Home server').querySelector<HTMLElement>('button.main');
    await press(main);
    const dialog = query<HTMLDialogElement>('.details') as HTMLDialogElement;
    // The browser reports the closing later.
    const closed = new Promise((resolve) =>
      dialog.addEventListener('close', resolve, { once: true }),
    );
    dialog.close();
    main?.click();
    await card.updateComplete;
    await closed;
    await settle();
    expect(dialog.open).toBe(true);
  });

  it('DET-1 A11Y-4 closes if the card leaves the page or the device is gone', async () => {
    await mount();
    const dialog = await openDetails('Old phone');
    card.remove();
    document.body.append(card);
    await settle();
    expect(query<HTMLDialogElement>('dialog.details')?.open).toBe(false);
    await openDetails('Old phone');
    await update((home) => {
      home.unassigned_clients = [];
    });
    expect(dialog.open).toBe(false);
    expect(query('.selection')).toBeNull();
  });

  it('DET-1 A11Y-4 closes if the device goes offline and offline devices are hidden', async () => {
    await mount(fakeHass(), { show_offline: false });
    const dialog = await openDetails('Home server');
    await update((home) => {
      client(home, 'Home server').connection_state = 'DISCONNECTED';
    });
    expect(dialog.open).toBe(false);
    expect(query('.selection')).toBeNull();
    expect(all('.row.faded')).toEqual([]);
  });

  it('FIND-3 drops the filter for a band that no longer occurs', async () => {
    await mount();
    await press('[data-focus="open-filters"]');
    await press('[data-focus="f:band_6"]');
    expect(query('.selection')).not.toBeNull();
    await update((home) => {
      Object.assign(client(home, 'Laptop red'), { wifi_band: '5', interface_name: 'AP:5G:0' });
    });
    expect(query('[data-focus="f:band_6"]')).toBeNull();
    expect(query('.selection')).toBeNull();
  });

  it('FIND-2 highlights the path until Esc or Clear', async () => {
    await mount();
    const select = async (name: string) => {
      const dialog = await openDetails(name);
      dialog.close();
      // The event arrives after a real task, which fake timers do not cover.
      await vi.waitFor(() => expect(dialog.querySelector('.sheet')).toBeNull());
    };
    await select('Weather station');
    expect(labels('.row.path')).toEqual([
      ...['FRITZ!Box', 'Library repeater', 'Attic repeater', 'Weather station'],
    ]);
    expect(labels('.row.selected')).toEqual(['Weather station']);
    expect(labels('.row.faded')).toContain('Attic camera');
    for (const element of all('.row, .row button')) {
      expect(getComputedStyle(element).backgroundColor).toBe('rgba(0, 0, 0, 0)');
    }
    await key(query('h2'), 'Escape');
    expect(labels('.row.path')).toEqual([]);
    await select('Old phone');
    expect(labels('.row.path')).toEqual(['Old phone']);
    await press('[data-focus="clear"]');
    expect(labels('.row.faded')).toEqual([]);
  });
});

describe('problems', () => {
  it('INS-1 INS-2 lists them with a cause and leads to a device in a collapsed branch', async () => {
    await mount();
    expect(problems()).toEqual([
      '1 repeater/switch offline',
      '1 slow repeater/switch link',
      '2 poor signals',
      '1 repeater on Wi-Fi',
    ]);
    expect(text(query('.open-problems ~ .badge'))).toBe('5');
    await collapse('Studio repeater');
    await press('.open-problems');
    await press('[data-focus="s:signal"]');
    expect(query('[data-focus="s:signal"]')?.getAttribute('aria-expanded')).toBe('true');
    expect(all('.affected p').map(text).join()).toContain('add a repeater');
    expect(query('.selection')?.textContent).toContain('2 of 24 devices');
    const target = all('.affected button').find((button) => text(button) === 'Robot mower');
    await press(target);
    expect(panel('problems').open).toBe(false);
    expect(labels('.row.selected')).toEqual(['Robot mower']);
    expect(focusedRow()).toBe('Robot mower');
    await press('[data-focus="s:signal"]');
    expect(query('.affected')).toBeNull();
    expect(labels('.row.selected')).toEqual([]);
  });

  it('INS-1 INS-5 has no button without problems, and Wi-Fi repeaters can be left out', async () => {
    await mount();
    card.setConfig({ report_wifi_repeaters: false });
    await settle();
    expect(problems()).not.toContain('1 repeater on Wi-Fi');
    await update(healthy);
    expect(query('.open-problems')).toBeNull();
    expect(query('.open-filters')).not.toBeNull();
  });

  it('INS-1 thresholds move the limits', async () => {
    await mount(fakeHass(), { thresholds: { weak: -90, good: -65, slow_uplink: 50 } });
    expect(problems()).toEqual(['1 repeater/switch offline', '2 repeaters on Wi-Fi']);
  });

  it('FIND-6 the focus finds a place if the last problem is solved meanwhile', async () => {
    await mount();
    await press('.open-problems');
    await update(healthy);
    expect(text(panel('problems'))).toContain('No problems found');
    await press('.problems .close');
    expect(focused()).toBe('open-filters');
  });

  it('FIND-8 a problem and the filters replace each other', async () => {
    await mount();
    await press('.open-filters');
    await type('mower');
    await press('[data-focus="f:wifi"]');
    await press('.filters .close');
    await press('.open-problems');
    expect(text(query('.problems .note'))).toContain('replaces the search and filters');
    await press('[data-focus="s:offline"]');
    expect(labels()).toEqual(['FRITZ!Box', 'Garden repeater']);
    expect(query<HTMLInputElement>('input')?.value).toBe('');
    expect(query('[data-focus="f:wifi"]')?.getAttribute('aria-pressed')).toBe('false');
    expect(query('.problems .note')).toBeNull();
    await press('.problems .close');
    expect(focused()).toBe('open-problems');
    expect(text(query('#problems-count'))).toBe('5 problems and 1 active');
    await press('.open-filters');
    expect(text(query('.filters .note'))).toContain('replaces the chosen problem');
    await type('mower');
    expect(query('.affected')).toBeNull();
    expect(labels('.row.selected')).toEqual(['Robot mower']);
  });
});

describe('search and filters', () => {
  it('FIND-1 FIND-7 searches in the panel and moves on in the bar', async () => {
    await mount();
    await press('.open-filters');
    expect(focused()).toBe('search');
    await type('laptop');
    expect(labels('.row.match')).toEqual(['Laptop red', 'Laptop grey']);
    expect(focused()).toBe('search');
    await key(query('input'), 'Enter');
    expect(panel().open).toBe(false);
    expect(focusedRow()).toBe('Laptop red');
    expect(text(query('.count'))).toBe('1 / 2');
    await press('[data-focus="next"]');
    expect(text(query('.count'))).toBe('2 / 2');
    expect(labels('.row.selected')).toEqual(['Laptop grey']);
    expect(text(query('[role="status"]'))).toBe('Laptop grey, 2 of 2');
    await press('.open-filters');
    await type('nothing like this');
    expect(text(query('.filters .result'))).toBe('0 of 24 devices');
    expect(query('.selection')?.textContent).toContain('No match');
    expect(query('.filters .show')?.getAttribute('aria-disabled')).toBe('true');
    await key(query('input'), 'Enter');
    expect(panel().open).toBe(true);
  });

  it.each([
    ['IP address', '192.0.2.21', 'Studio repeater'],
    ['MAC address', '02-00-00-00-00-0a', 'Robot mower'],
    ['MAC address without separators', '02000000000a', 'Robot mower'],
  ])('FIND-1 finds a device by its %s', async (_, value, name) => {
    await mount();
    await press('.open-filters');
    await type(value);
    expect(labels('.row.match')).toEqual([name]);
  });

  it('FIND-3 combines filters and says if nothing is left', async () => {
    await mount();
    await press('.open-filters');
    // Library repeater uses 2.4 and 5 GHz at the same time and counts for both.
    expect(all('.filters .filter').map(text)).toEqual([
      ...['6 on LAN', '13 on Wi-Fi', '8 on 2.4 GHz', '5 on 5 GHz', '1 on 6 GHz'],
      ...['5 weak or poor signals', '5 not connected'],
    ]);
    await press('[data-focus="f:band_6"]');
    expect(labels()).toEqual(['FRITZ!Box', 'Studio repeater', 'Laptop red']);
    const weak = query('[data-focus="f:weak"]') as HTMLButtonElement;
    expect(weak.getAttribute('aria-disabled')).toBe('true');
    await press('[data-focus="f:band_5"]');
    expect(query('[data-focus="f:band_6"]')?.getAttribute('aria-pressed')).toBe('false');
    await press('[data-focus="f:offline"]');
    expect(labels()).toContain('Old phone');
    await press('[data-focus="filters-clear"]');
    expect(labels()).toHaveLength(25);
    await press('[data-focus="f:weak"]');
    await update((home) => {
      healthy(home);
      client(home, 'Door bell').signal_strength = -50;
    });
    expect(content()).toContain('No device passes these filters');
  });

  it('FIND-5 filters by what a device is connected to and by area', async () => {
    await mount();
    await press('.open-filters');
    const choose = async (name: string, label: string) => {
      const select = query(`[data-focus="d:${name}"]`) as HTMLSelectElement;
      const names = [...select.options].map(text);
      select.selectedIndex = names.findIndex((option) => option.startsWith(label));
      select.dispatchEvent(new Event('change'));
      await settle();
      return names;
    };
    expect(await choose('parent', 'Studio repeater')).toEqual([
      'Everything',
      'Attic repeater (2)',
      'FRITZ!Box (10)',
      'Garden repeater (1)',
      'Library repeater (4)',
      'Studio repeater (3)',
      'Workshop switch (2)',
      'No connection reported (2)',
    ]);
    expect(labels()).toHaveLength(5);
    expect(await choose('area', 'Garden')).toEqual(['All areas', 'Garden (1)', 'No area (2)']);
    expect(labels()).toEqual(['FRITZ!Box', 'Studio repeater', 'Robot mower']);
    expect(text(query('.open-filters ~ .badge'))).toBe('2');
    await press('[data-focus="clear"]');
    expect((query('[data-focus="d:parent"]') as HTMLSelectElement).value).toBe('*');
    expect(labels()).toHaveLength(25);
  });

  it('FIND-4 FIND-6 closing the panel keeps search and filters', async () => {
    await mount();
    const close = {
      esc: () => key(query('input'), 'Escape'),
      button: () => press('.filters .close'),
      beside: async () => {
        for (const event of ['pointerdown', 'click'])
          panel().dispatchEvent(new MouseEvent(event, { bubbles: true }));
        await settle();
      },
    };
    for (const how of Object.values(close)) {
      await press('.open-filters');
      await type('repeater');
      if (query('[data-focus="f:wifi"]')?.getAttribute('aria-pressed') !== 'true')
        await press('[data-focus="f:wifi"]');
      await how();
      expect(panel().open).toBe(false);
      expect(focused()).toBe('open-filters');
      expect(query<HTMLInputElement>('input')?.value).toBe('repeater');
      expect(text(query('.open-filters ~ .badge'))).toBe('2');
      // A later update must not open it again.
      await update(() => {});
      expect(panel().open).toBe(false);
    }
    // Without a panel, Esc resets everything.
    await key(query('h2'), 'Escape');
    expect(query('.open-filters ~ .badge')).toBeNull();
    expect(query('.selection')).toBeNull();
  });

  it('FIND-6 a selection of text that ends next to the panel does not close it', async () => {
    await mount();
    await press('.open-filters');
    query('input')?.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, composed: true }));
    // The browser sends the click to the common ancestor, which is the dialog.
    panel().dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await settle();
    expect(panel().open).toBe(true);
  });

  it('VIEW-1 changes the look of the list in a panel of its own and remembers it', async () => {
    await mount();
    await press('.open-view');
    expect(panel('view').open).toBe(true);
    expect(all('.view .filter').map(text)).toEqual([
      'Group by connection',
      'Sort by IP address',
      'Show the Wi-Fi standard',
    ]);
    const reset = query('[data-focus="view-reset"]');
    expect(reset?.getAttribute('aria-disabled')).toBe('true');
    for (const id of ['group_by_connection', 'sort_by', 'show_wifi_standard']) {
      await press(`[data-focus="f:${id}"]`);
      expect(query(`[data-focus="f:${id}"]`)?.getAttribute('aria-pressed')).toBe('true');
    }
    expect(all('.group-name').length).toBeGreaterThan(0);
    expect(text(row('Tablet blue'))).toContain('up to Wi-Fi 6');
    expect(text(row('Tablet blue'))).toContain('192.0.2.13');
    // The panel stays open, and the filters are something else.
    expect(panel('view').open).toBe(true);
    expect(query('.open-filters ~ .badge')).toBeNull();

    // A new card in the same browser, for example after the page was reloaded.
    card.remove();
    await mount();
    expect(all('.group-name').length).toBeGreaterThan(0);
    await press('.open-view');
    await press('[data-focus="view-reset"]');
    expect(all('.group-name')).toEqual([]);
    expect(text(query('.view [role="status"]'))).toBe('The view was reset.');
    expect(localStorage).toHaveLength(0);
  });

  it('VIEW-1 counts for all cards of this type, also in another tab', async () => {
    await mount();
    const first = card;
    await mount();
    const second = card;
    const grouped = ({ shadowRoot }: WifiTreeCard) => !!shadowRoot?.querySelector('.group-name');
    await press('[data-focus="f:group_by_connection"]');
    await first.updateComplete;
    expect([grouped(first), grouped(second)]).toEqual([true, true]);

    // One choice does not undo the one made in the other card.
    card = first;
    await press('[data-focus="f:sort_by"]');
    const saved = () => JSON.parse(localStorage.getItem('wifi-tree-card-view') ?? 'null');
    expect(saved()).toEqual({ group_by_connection: true, sort_by: 'ip' });

    // The browser only tells the other tabs.
    localStorage.clear();
    window.dispatchEvent(new StorageEvent('storage', { key: 'wifi-tree-card-view' }));
    await settle();
    expect(grouped(first)).toBe(false);

    // Home Assistant keeps the cards of a dashboard view that is not on screen.
    second.remove();
    await press('[data-focus="f:group_by_connection"]');
    document.body.append(second);
    await second.updateComplete;
    expect(grouped(second)).toBe(true);
    second.remove();
  });

  it('VIEW-1 starts with the configuration, which also counts while editing', async () => {
    await mount(fakeHass(), { group_by_connection: true });
    expect(all('.group-name').length).toBeGreaterThan(0);
    await press('.open-view');
    await press('[data-focus="f:group_by_connection"]');
    expect(all('.group-name')).toEqual([]);
    await press('.view .close');
    expect(focused()).toBe('open-view');
    card.preview = true;
    await settle();
    expect(all('.group-name').length).toBeGreaterThan(0);
    expect(query('.open-view')).toBeNull();
  });

  it('FIND-6 has round buttons for problems, view and filters in this order', async () => {
    await mount();
    const buttons = all('.tools button');
    expect(buttons.map((button) => button.getAttribute('aria-label'))).toEqual([
      'Problems',
      'View',
      'Search and filter',
    ]);
    const [left, right] = buttons.map((button) => button.getBoundingClientRect()) as [
      DOMRect,
      DOMRect,
    ];
    expect(left.top).toBe(right.top);
    expect(right.left - left.right).toBeGreaterThanOrEqual(8);
    const badge = query('.open-problems ~ .badge') as HTMLElement;
    // A circle for one digit.
    expect(badge.offsetWidth).toBe(badge.offsetHeight);
  });

  it('FIND-7 counts what is left and leads to it', async () => {
    await mount();
    await press('.open-filters');
    expect(text(query('.filters .result'))).toBe('24 of 24 devices');
    // Without a filter there is nothing to lead to.
    await press('.filters .show');
    expect(focused()).toBe('open-filters');
    await press('.open-problems');
    await press('[data-focus="s:slow"]');
    await collapse('FRITZ!Box');
    expect(text(query('.problems .show'))).toBe('Show 1 device');
    await press('.problems .show');
    expect(focusedRow()).toBe('Attic repeater');
    expect(labels('.row.selected')).toEqual([]);
  });

  it('A11Y-4 closes the panel if the card leaves the page', async () => {
    await mount();
    await press('.open-filters');
    card.remove();
    document.body.append(card);
    await settle();
    expect(panel().open).toBe(false);
  });
});

describe('source', () => {
  const set = async (state: HomeAssistant['states'][string] | undefined) => {
    const hass = card.hass as HomeAssistant;
    const { [SENSOR]: _, ...states } = hass.states;
    card.hass = { ...hass, states: state ? { ...states, [SENSOR]: state } : states };
    await settle();
  };

  it('SRC-5 USE-5 A11Y-16 keeps the last known mesh while there is no new data', async () => {
    await mount();
    await set(unavailable('2026-01-15T13:30:00Z'));
    expect(text(query('.message.warn'))).toMatch(/No new data since .*30.*last known state/);
    expect(text(query('[role="status"]'))).toContain('No new data since');
    expect(query('.time')).toBeNull();
    expect(labels()).toHaveLength(25);
    await set(sensor());
    expect(query('.message.warn')).toBeNull();
    expect(text(query('[role="status"]'))).toBe('The mesh is up to date again.');
  });

  it('SRC-4 SRC-5 USE-5 says what is missing', async () => {
    await mount(fakeHass(() => {}, { states: {} }));
    expect(content()).toContain('An administrator can install it');
    expect(query('.tools')).toBeNull();
    await set(unavailable());
    expect(content()).not.toContain('No new data since');
    card.setConfig({ entity: 'sensor.nope' });
    await settle();
    expect(content()).toContain('sensor.nope was not found');
    card.setConfig({ entity: SENSOR });
    await settle();
    expect(content()).toContain('has no data right now');
    await set({ state: '3', attributes: {} });
    expect(content()).toContain('contains no mesh');
  });

  it('SRC-4 TREE-5 survives damaged data', async () => {
    const damaged: unknown[] = [
      { mesh_nodes: null },
      { mesh_nodes: [null, 1, 'x', []] },
      { mesh_nodes: [{ uid: 'a', parent_uid: 'a', clients: [null, {}] }], unassigned_clients: 7 },
    ];
    await mount();
    for (const attributes of damaged) {
      await set({ state: '1', attributes: attributes as Record<string, unknown> });
      expect(query('ha-card')).not.toBeNull();
    }
  });

  it('PERF-4 A11Y-17 an update keeps focus and position and says nothing', async () => {
    await mount();
    const button = row('Tablet blue').querySelector('.main') as HTMLButtonElement;
    button.focus();
    const { top } = button.getBoundingClientRect();
    await update((home) => {
      Object.assign(client(home, 'Tablet blue'), { signal_strength: -70, max_rx_kbps: 65_000 });
    });
    expect(text(row('Tablet blue'))).toContain('-70 dBm');
    expect(focusedRow()).toBe('Tablet blue');
    expect(button.getBoundingClientRect().top).toBe(top);
    expect(text(query('[role="status"]'))).toBe('');
  });

  it('PERF-1 does not render again on unrelated changes', async () => {
    const hass = fakeHass();
    await mount(hass);
    const render = vi.spyOn(card as unknown as { render(): unknown }, 'render');
    card.hass = { ...hass, states: { ...hass.states, 'sun.sun': { state: 'x', attributes: {} } } };
    await settle();
    expect(render).not.toHaveBeenCalled();
    await update((home) => home.unassigned_clients.pop());
    expect(render).toHaveBeenCalled();
  });

  it('PERF-2 PERF-4 shows 200 devices', async () => {
    await mount(
      fakeHass((home) => {
        const [first] = home.mesh_nodes[1]?.clients ?? [];
        for (let n = 0; n < 200; n++) {
          const mac = `02:00:00:00:02:${n.toString(16).padStart(2, '0')}`;
          home.mesh_nodes[1]?.clients.push({ ...first, name: `Sensor ${n}`, mac });
        }
      }),
    );
    expect(all('.row')).toHaveLength(225);
  });
});

describe('card', () => {
  it('I18N-1 speaks German', async () => {
    await mount(
      fakeHass(() => {}, { language: 'de' }),
      { title: 'Zuhause' },
    );
    expect(text(query('h2'))).toBe('Zuhause');
    expect(content()).toContain('19 von 24 Geräten verbunden');
    expect(query('ha-card')?.getAttribute('lang')).toBe('de');
  });

  it('SRC-2 show_offline hides devices that are not connected, but no repeater', async () => {
    await mount(fakeHass(), { show_offline: false });
    expect(labels()).toContain('Garden repeater');
    for (const name of ['Laptop grey', 'Pond pump', 'Old phone']) {
      expect(labels()).not.toContain(name);
    }
  });

  it('LAY-1 offers the editor form and card metadata', async () => {
    await mount();
    const form = WifiTreeCard.getConfigForm();
    expect(form.computeLabel({ name: 'entity' })).toBe('Topology sensor');
    expect(WifiTreeCard.getStubConfig()).toEqual({});
    expect(card.getCardSize()).toBeGreaterThan(3);
    expect(card.getGridOptions().rows).toBe('auto');
    expect(() => card.setConfig({ title: 1 })).toThrow();
    const { customCards } = window as unknown as { customCards: { type: string }[] };
    expect(customCards.map((entry) => entry.type)).toContain('wifi-tree-card');
  });
});
