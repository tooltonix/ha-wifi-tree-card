import AxeBuilder from '@axe-core/playwright';
import { expect, type Locator, type Page, test } from '@playwright/test';
import { SENSOR } from '../test/fixtures/home';
import { HomeAssistant, open, type Role } from './home-assistant';

let ha: HomeAssistant;
test.beforeAll(({ baseURL }) => {
  ha = new HomeAssistant(baseURL as string);
});
test.beforeEach(() => ha.standIn('normal'));

/** The box, 5 repeaters and switches, 17 devices and 2 without a connection. */
const ROWS = 25;

/** Playwright looks inside shadow roots, so plain selectors work. */
async function openCard(page: Page, role: Role, language = 'en'): Promise<Locator> {
  await open(page, role, '/wifi-mesh', language);
  const card = page.locator('wifi-tree-card');
  await expect(card.locator('li')).toHaveCount(ROWS);
  return card;
}
const device = (card: Locator, name: string): Locator =>
  card
    .locator('li')
    .filter({ has: card.page().getByTitle(name, { exact: true }) })
    .last();

/** Axe needs the hosts of all shadow roots around the card. */
const shadowPath = (card: Locator): Promise<[string, string, ...string[]]> =>
  card.evaluate((element) => {
    const path: string[] = [];
    for (let host: Element | undefined = element; host; ) {
      path.unshift(host.localName);
      const root = host.getRootNode();
      host = root instanceof ShadowRoot ? root.host : undefined;
    }
    return path as [string, string, ...string[]];
  });

for (const role of ['admin', 'user', 'viewer'] as const) {
  test(`SRC-1 SRC-2 TREE-1 TREE-4: the tree without any option (${role})`, async ({ page }) => {
    const card = await openCard(page, role);
    // Box → repeater → repeater → device
    await expect(
      device(card, 'Library repeater')
        .locator('li')
        .filter({ has: page.getByTitle('Attic repeater') })
        .locator('li')
        .filter({ has: page.getByTitle('Attic camera') }),
    ).toBeVisible();
    await expect(card.locator('section')).toContainText('No connection reported');
    await expect(card.locator('section li')).toHaveCount(2);
    await expect(card.locator('header')).toContainText('19 of 24 devices connected');
    await expect(card.locator('.message.warn, .empty')).toHaveCount(0);
  });
}

test('ROW-1 ROW-2: rows show connection, rate and signal', async ({ page }) => {
  const card = await openCard(page, 'user');
  const mower = device(card, 'Robot mower');
  await expect(mower).toContainText('Wi-Fi 2.4 GHz');
  await expect(mower.locator('.signal')).toHaveText('-82 dBm');
  const studio = device(card, 'Studio repeater').locator('.row').first();
  await expect(studio).toContainText('1 Gbit/s');
  await expect(studio).toContainText('3 devices');
});

test('VIEW-1: the chosen view survives a reload', async ({ page }) => {
  const card = await openCard(page, 'viewer');
  await expect(card.locator('.group')).toHaveCount(0);
  await card.getByRole('button', { name: 'View', exact: true }).click();
  await card.getByRole('button', { name: 'Group by connection' }).click();
  await page.keyboard.press('Escape');
  await expect(card.locator('.group').first()).toBeVisible();
  await page.reload();
  await expect(card.locator('.group').first()).toBeVisible();
});

test('SRC-5: without new data the last tree stays, with a message', async ({ page }) => {
  const card = await openCard(page, 'user');
  await ha.standIn('silent');
  await expect(card.locator('.message.warn')).toContainText('No new data since');
  await expect(card.locator('li')).toHaveCount(ROWS);
  await ha.standIn('normal');
  await expect(card.locator('.message.warn')).toHaveCount(0);

  // Nothing is known after the page was opened, but the integration is there.
  await ha.standIn('silent');
  await page.reload();
  await expect(card).toContainText('FRITZ! Mesh has no data right now');
  await ha.standIn('normal');
  await expect(card.locator('li')).toHaveCount(ROWS);
});

test('INS-1 INS-2 PERF-4: a repeater goes offline while the card is open', async ({ page }) => {
  const card = await openCard(page, 'user');
  const problems = card.getByRole('button', { name: 'Problems' });
  await device(card, 'Home server').locator('button.main').focus();
  await ha.standIn('moved');
  await expect(device(card, 'Attic repeater').locator('.row').first()).toContainText('Offline');
  await expect(
    device(card, 'FRITZ!Box').locator('> ul > li').filter({ hasText: 'Studio display' }),
  ).toBeVisible();
  await expect(device(card, 'Home server').locator('button.main')).toBeFocused();
  await problems.click();
  await card.getByRole('button', { name: '2 repeaters/switches offline' }).click();
  await expect(card.locator('.affected')).toContainText('Attic repeater');
  await expect(card.locator('.affected')).toContainText('It probably has no power');
});

test('FIND-1 FIND-3 FIND-4: search and filters narrow the tree', async ({ page }) => {
  const card = await openCard(page, 'user');
  const toggle = card.getByRole('button', { name: 'Search and filter' });
  const panel = card.getByRole('dialog', { name: 'Search and filter' });
  await toggle.click();
  await panel.getByRole('searchbox').fill('192.0.2.2');
  await page.keyboard.press('Enter');
  await expect(panel).toBeHidden();
  // Enter leads to the match but does not open its details.
  await expect(card.getByRole('dialog')).toHaveCount(0);
  await expect(card.locator('.count')).toHaveText(/^1 \/ \d+$/);
  await card.getByRole('button', { name: 'Next match' }).click();
  await expect(card.locator('.count')).toHaveText(/^2 \/ \d+$/);
  // The bar at the bottom must not cover the match.
  await expect
    .poll(async () => {
      const row = await card.locator('.row.selected').boundingBox();
      const bar = await card.locator('.selection').boundingBox();
      return row && bar ? row.y >= 0 && row.y + row.height <= bar.y : false;
    })
    .toBe(true);
  // Esc closes only the panel, even from the search field.
  await toggle.click();
  await panel.getByRole('searchbox').focus();
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(toggle).toBeFocused();
  await expect(card.locator('.row.match')).not.toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(card.locator('.row.match')).toHaveCount(0);

  await toggle.click();
  await panel.getByLabel('Connected to').selectOption({ label: 'Studio repeater (3)' });
  await expect(panel.getByRole('status')).toHaveText('3 of 24 devices');
  await expect(panel.getByRole('button', { name: '0 on LAN' })).toBeDisabled();
  await panel.getByRole('button', { name: 'Clear' }).click();
  await panel.getByRole('button', { name: '6 on LAN' }).click();
  // A tap next to the panel.
  await page.mouse.click(10, 400);
  await expect(panel).toBeHidden();
  await expect(card.locator('.selection')).toContainText('6 of 24 devices');
  await expect(card.getByTitle('Robot mower')).toHaveCount(0);
  await card.getByRole('button', { name: 'Clear' }).click();
  await expect(card.locator('.row')).toHaveCount(ROWS);
});

test('ROW-5 DET-1: the details lead to more-info and to the device page', async ({ page }) => {
  const card = await openCard(page, 'admin');
  const details = card.getByRole('dialog', { name: 'Robot mower' });
  await device(card, 'Robot mower').locator('button.main').click();
  await expect(details).toContainText('Studio repeater');
  await details.getByRole('button', { name: 'More info' }).click();
  await expect(details).toBeHidden();
  const dialog = page.locator('ha-more-info-dialog');
  await expect(dialog).toContainText('Robot mower');
  await expect(dialog).toContainText('Connected');
  await page.keyboard.press('Escape');
  await expect(dialog.getByRole('dialog')).toHaveCount(0);

  await device(card, 'Robot mower').locator('button.main').click();
  await details.getByRole('button', { name: 'Device page' }).click();
  await expect(page).toHaveURL(/\/config\/devices\/device\/\w+/);
  await expect(page.locator('ha-config-device-page')).toContainText('Robot mower');
});

test('LAY-1: the card can be added and configured in the visual editor', async ({ page }) => {
  await open(page, 'admin', '/mesh-editor?edit=1');
  await page.getByRole('button', { name: 'Add card' }).first().click();
  await page.getByText('By card', { exact: true }).click();
  await page.getByRole('textbox').first().fill('WiFi Tree');
  // From 2026.12 a button covers the text. A forced click hits whatever is on top.
  await page.getByText('WiFi Tree Card', { exact: true }).first().click({ force: true });

  const dialog = page.locator('hui-dialog-edit-card');
  const preview = dialog.locator('wifi-tree-card');
  await expect(preview.locator('li')).toHaveCount(ROWS);
  await dialog.getByRole('textbox', { name: 'Title' }).fill('My mesh');
  await expect(preview.locator('header h2')).toHaveText('My mesh');

  const good = dialog.getByRole('spinbutton', { name: 'Good signal from' });
  const weak = dialog.getByRole('spinbutton', { name: 'Weak signal from' });
  await good.fill('-80');
  await weak.fill('-70');
  await expect(dialog).toContainText('must be lower than');
  await weak.fill('-90');
  await expect(preview.locator('li')).toHaveCount(ROWS);

  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog.getByRole('dialog')).toBeHidden();
  const config = await ha.command<{ views: { cards: unknown[] }[] }>({
    type: 'lovelace/config',
    url_path: 'mesh-editor',
  });
  expect(config.views[0]?.cards).toEqual([
    { type: 'custom:wifi-tree-card', title: 'My mesh', thresholds: { good: -80, weak: -90 } },
  ]);
});

test('SRC-1: finds the sensor after it was renamed', async ({ page }) => {
  const rename = (from: string, to: string) =>
    ha.command({ type: 'config/entity_registry/update', entity_id: from, new_entity_id: to });
  await rename(SENSOR, 'sensor.my_mesh');
  try {
    await openCard(page, 'user');
  } finally {
    await rename('sensor.my_mesh', SENSOR);
  }
});

test('SAFE-1 SAFE-3: the card only reads and contacts nobody', async ({ page }) => {
  const calls: string[] = [];
  const foreign: string[] = [];
  page.on('websocket', (socket) =>
    socket.on('framesent', ({ payload }) => {
      const text = String(payload);
      // Home Assistant's own page logs a command its server does not know. The card sends no commands.
      const ownLog = text.includes('"domain":"system_log"') && text.includes('unknown_command');
      if (text.includes('"call_service"') && !ownLog) calls.push(text);
    }),
  );
  page.on('request', (request) => {
    const { protocol, hostname } = new URL(request.url());
    if (protocol.startsWith('http') && hostname !== '127.0.0.1') foreign.push(request.url());
  });
  const card = await openCard(page, 'admin');
  await card.getByRole('button', { name: 'Problems' }).click();
  await card.locator('.problem').first().click();
  await page.keyboard.press('Escape');
  await card.locator('button.main').first().click();
  await page.keyboard.press('Escape');
  expect(calls).toEqual([]);
  // Home Assistant itself loads brand images from the internet, but not on a dashboard.
  expect(foreign).toEqual([]);
});

test('I18N-1: works in German', async ({ page }) => {
  const card = await openCard(page, 'viewer', 'de');
  await expect(card.locator('header h2')).toHaveText('WLAN-Mesh');
  await expect(card).toContainText('Keine Verbindung gemeldet');
  await expect(device(card, 'Robot mower')).toContainText('WLAN 2,4 GHz');
});

test('A11Y-1: a branch can be collapsed with the keyboard', async ({ page }) => {
  const card = await openCard(page, 'user');
  await card.getByRole('button', { name: 'Collapse Studio repeater' }).focus();
  await page.keyboard.press('Enter');
  const expand = card.getByRole('button', { name: 'Expand Studio repeater' });
  await expect(expand).toBeFocused();
  await expect(expand).toHaveAttribute('aria-expanded', 'false');
  await expect(card.getByTitle('Robot mower')).toHaveCount(0);
});

for (const scheme of ['light', 'dark'] as const) {
  test(`A11Y-2: axe finds no WCAG 2.2 AA violations in the ${scheme} theme`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    const card = await openCard(page, 'admin');
    const check = async () => {
      const { violations } = await new AxeBuilder({ page })
        .include({ fromShadowDom: await shadowPath(card) })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(
        violations.map(({ id, nodes }) => [id, nodes.length, nodes[0]?.html, nodes[0]?.any]),
      ).toEqual([]);
    };
    // Colours are only right once the panel has stopped moving.
    const still = (name: string) =>
      card
        .locator(`dialog.${name}`)
        .evaluate((panel) =>
          Promise.allSettled(
            panel.getAnimations({ subtree: true }).map(({ finished }) => finished),
          ),
        );
    await check();
    await card.getByRole('button', { name: 'Search and filter' }).click();
    await card.getByRole('button', { name: '13 on Wi-Fi' }).click();
    await still('filters');
    await check();
    await card.getByRole('button', { name: 'Close' }).click();
    await check();
    await card.getByRole('button', { name: 'Problems' }).click();
    await card.locator('.problem').first().click();
    await still('problems');
    await check();
    await card.getByRole('button', { name: 'Close' }).click();
    // The problem leaves only a few rows.
    await card.locator('button.main').nth(1).click();
    await expect(card.locator('dialog.details')).toBeVisible();
    await still('details');
    await check();
  });
}
