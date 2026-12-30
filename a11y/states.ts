/** Every state of the card that a user can see. */
import type { Locator, Page } from '@playwright/test';
import {
  change,
  changeMesh,
  type Language,
  type Options,
  openCard,
  setMesh,
  setSensor,
  still,
} from './card';

export const TEXT = {
  en: {
    filter: /^Search and filter/,
    view: /^View/,
    problems: /^Problems/,
    collapse: 'Collapse Studio repeater',
  },
  de: {
    filter: /^Suchen und filtern/,
    view: /^Ansicht/,
    problems: /^Probleme/,
    collapse: 'Studio repeater zuklappen',
  },
} satisfies Record<Language, Record<string, RegExp | string>>;

interface Context {
  page: Page;
  card: Locator;
  text: (typeof TEXT)[Language];
}
interface State {
  query?: string;
  run?(context: Context): Promise<unknown>;
}

const press = (card: Locator, name: RegExp | string) => card.getByRole('button', { name }).click();
export const row = (card: Locator, name: string): Locator =>
  card.locator('button.main').filter({ hasText: name }).first();

const search = async ({ page, card, text }: Context, query: string) => {
  await press(card, text.filter);
  await card.locator('input').fill(query);
  // The jump to the first match.
  await page.clock.runFor(500);
};
const openProblem = async ({ card, text }: Context) => {
  await press(card, text.problems);
  await card.locator('.problem').first().click();
};
const unavailable = { state: 'unavailable', attributes: {} };

/** Nine levels, one below the other. */
const deepLevels = (card: Locator) =>
  setMesh(card, {
    unassigned_clients: [],
    mesh_nodes: Array.from({ length: 9 }, (_, n) => ({
      uid: `n-${n}`,
      name: n ? `Extension repeater number ${n}` : 'FRITZ!Box',
      mac: `02:00:00:00:01:0${n}`,
      role: n ? 'slave' : 'master',
      parent_uid: n ? `n-${n - 1}` : null,
      parent_link_type: 'WLAN',
      parent_link_state: 'CONNECTED',
      parent_interface_name: 'UPLINK:5G:0',
      parent_max_rx_kbps: 866_700,
      parent_max_tx_kbps: 866_700,
      clients: [],
    })),
  });

export const STATES = {
  list: {},
  grouped: {
    run: ({ card }: Context) =>
      change(card, (element) =>
        element.setConfig({ group_by_connection: true, show_wifi_standard: true, sort_by: 'ip' }),
      ),
  },
  'grouped, deep levels': {
    run: async ({ card }: Context) => {
      await changeMesh(card, (home) => {
        // One behind the other, the last ones without an indent.
        for (const [n, node] of home.mesh_nodes.entries()) {
          node.parent_uid = n ? home.mesh_nodes[n - 1]?.uid : null;
        }
      });
      await change(card, (element) => element.setConfig({ group_by_connection: true }));
    },
  },
  collapsed: { run: ({ card, text }: Context) => press(card, text.collapse) },
  selected: {
    run: async ({ page, card }: Context) => {
      await row(card, 'Robot mower').click();
      await page.keyboard.press('Escape');
    },
  },
  search: {
    run: async (context: Context) => {
      await search(context, 'repeater');
      await context.page.keyboard.press('Escape');
    },
  },
  filter: {
    run: async ({ page, card, text }: Context) => {
      await press(card, text.filter);
      await card.locator('[data-focus="f:weak"]').click();
      await page.keyboard.press('Escape');
    },
  },
  'filter panel': {
    run: async ({ card, text }: Context) => {
      await press(card, text.filter);
      await card.locator('select').last().selectOption('Library');
      await card.locator('[data-focus="f:wifi"]').click();
    },
  },
  'view panel': {
    run: async ({ card, text }: Context) => {
      await press(card, text.view);
      await card.locator('[data-focus="f:group_by_connection"]').click();
    },
  },
  'no match in the panel': { run: (context: Context) => search(context, 'nothing') },
  'no match': {
    run: async (context: Context) => {
      await search(context, 'nothing');
      await context.page.keyboard.press('Escape');
    },
  },
  'nothing passes the filters': {
    run: async ({ page, card, text }: Context) => {
      await press(card, text.filter);
      await card.locator('[data-focus="f:weak"]').click();
      await page.keyboard.press('Escape');
      // Everything has moved closer.
      await changeMesh(card, (home) => {
        for (const client of home.mesh_nodes.flatMap(({ clients }) => clients)) {
          if (client.signal_strength) client.signal_strength = -45;
        }
      });
    },
  },
  details: { run: ({ card }: Context) => row(card, 'Library repeater').click() },
  'details of a problem': { run: ({ card }: Context) => row(card, 'Robot mower').click() },
  'details of an offline repeater': {
    run: ({ card }: Context) => row(card, 'Garden repeater').click(),
  },
  'problem panel': { run: openProblem },
  problem: {
    run: async (context: Context) => {
      await openProblem(context);
      await context.page.keyboard.press('Escape');
    },
  },
  'no new data': {
    run: ({ card }: Context) =>
      setSensor(card, { ...unavailable, last_changed: '2026-01-15T13:30:00Z' }),
  },
  'no new data, time unknown': { run: ({ card }: Context) => setSensor(card, unavailable) },
  'no sensor': { query: '&state=empty' },
  'sensor not ready': {
    query: '&state=empty',
    run: ({ card }: Context) => setSensor(card, unavailable),
  },
  'unknown sensor': {
    run: ({ card }: Context) =>
      change(card, (element) => element.setConfig({ entity: 'sensor.other' })),
  },
  'no mesh': {
    run: ({ card }: Context) =>
      change(card, (element) => {
        const { states } = element.hass;
        const other = { state: '1', attributes: {} };
        element.hass = { ...element.hass, states: { ...states, 'sensor.other': other } };
        element.setConfig({ entity: 'sensor.other' });
      }),
  },
  'missing values': {
    run: ({ card }: Context) =>
      changeMesh(card, (home) => {
        for (const client of home.mesh_nodes.flatMap(({ clients }) => clients)) {
          for (const name of Object.keys(client)) {
            if (!['name', 'mac', 'connection_type', 'connection_state'].includes(name)) {
              delete client[name];
            }
          }
        }
      }),
  },
  'deep levels': { run: ({ card }: Context) => deepLevels(card) },
  'details, deep levels': {
    run: async ({ card }: Context) => {
      await deepLevels(card);
      await card.locator('button.main').last().click();
    },
  },
  'long names': {
    run: async ({ page, card }: Context) => {
      const long = (name: unknown, n: number) =>
        n % 2
          ? `${name} next to the staircase behind the large wardrobe on the second floor`
          : `${name}_Funksteckdosenverlaengerungskabel_020000000000`;
      await changeMesh(card, (home) => {
        for (const [n, node] of home.mesh_nodes.entries()) {
          node.name = long(node.name, n);
          for (const [m, client] of node.clients.entries()) client.name = long(client.name, m);
        }
      });
      await card.locator('button.main').nth(3).click();
      await page.keyboard.press('Escape');
    },
  },
} satisfies Record<string, State>;

export type StateName = keyof typeof STATES;
export const STATE_NAMES = Object.keys(STATES) as StateName[];

/** Opens the card and brings it into a state. */
export async function enter(page: Page, name: StateName, options: Options = {}): Promise<Locator> {
  const state: State = STATES[name];
  const card = await openCard(page, { ...options, query: state.query ?? '' });
  await state.run?.({ page, card, text: TEXT[options.language ?? 'en'] });
  await still(page);
  return card;
}
