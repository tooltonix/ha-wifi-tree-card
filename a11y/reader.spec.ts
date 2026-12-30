/** What a screen reader gets: the accessibility tree of the browser, and status messages. */
import { expect, type Page, test } from '@playwright/test';
import { change, changeMesh, getMesh, type Language, setMesh, setSensor } from './card';
import { accessibilityTree, heard, listen } from './measure';
import { enter, row, type StateName } from './states';

// Update with `npm run test:a11y -- --update-snapshots` and read the difference: it is what a
// screen reader user gets.
const SNAPSHOTS: [StateName, Language][] = [
  ['list', 'en'],
  ['list', 'de'],
  ['grouped', 'en'],
  ['search', 'en'],
  ['filter panel', 'en'],
  ['view panel', 'en'],
  ['problem panel', 'en'],
  ['details of a problem', 'en'],
  ['no sensor', 'en'],
  ['no new data', 'en'],
  ['deep levels', 'en'],
];
for (const [name, language] of SNAPSHOTS) {
  test(`A11Y-18 A11Y-19: accessibility tree of "${name}" (${language})`, async ({ page }) => {
    const card = await enter(page, name, { language });
    expect(await accessibilityTree(card)).toMatchSnapshot(
      `${name.replaceAll(' ', '-')}-${language}.txt`,
    );
  });
}

test('A11Y-18: the level of every device matches the tree', async ({ page }) => {
  const card = await enter(page, 'deep levels');
  const tree = await accessibilityTree(card);
  const levels = [...tree.matchAll(/listitem.*level=(\d)/g)].map(([, level]) => Number(level));
  expect(levels).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
});

test('A11Y-19: every control has a name that contains its visible text', async ({ page }) => {
  for (const name of ['search', 'filter panel', 'problem panel', 'details'] as const) {
    const card = await enter(page, name, { language: 'de' });
    const wrong = await card.evaluate((host) => {
      const clean = (text = '') => text.replace(/\s+/g, ' ').trim().toLowerCase();
      return [...(host.shadowRoot?.querySelectorAll<HTMLElement>('button') ?? [])]
        .filter((button) => button.checkVisibility())
        .filter((button) => {
          const label = button.getAttribute('aria-label');
          const visible = clean(button.textContent);
          return label === null ? visible === '' : !clean(label).includes(visible);
        })
        .map((button) => button.outerHTML.slice(0, 120));
    });
    expect(wrong).toEqual([]);
  }
});

test.describe('A11Y-16: results are announced', () => {
  const said = async (page: Page) => (await heard(page)).join(' | ');

  for (const dialog of ['no dialog', 'filter panel', 'details'] as const) {
    test(`the sensor becomes unavailable and comes back, ${dialog}`, async ({ page }) => {
      const card = await enter(page, 'list');
      const home = await getMesh(card);
      if (dialog === 'filter panel') await card.locator('.open-filters').click();
      if (dialog === 'details') await card.locator('button.main').nth(1).click();
      await listen(page);
      await setSensor(card, { state: 'unavailable', attributes: {} });
      // Once, not twice.
      const count = async (text: string) =>
        (await heard(page)).filter((line) => line.includes(text)).length;
      expect(await count('No new data')).toBe(1);
      await setMesh(card, home);
      expect(await count('up to date again')).toBe(1);
    });
  }

  test('the same result twice', async ({ page }) => {
    const card = await enter(page, 'list');
    await card.locator('.open-filters').click();
    await listen(page);
    await card.locator('.filters .reset').click();
    await card.locator('.filters .reset').click();
    const lines = (await heard(page)).filter((line) => line.includes('24 of 24'));
    expect(lines).toHaveLength(2);
  });

  test('number of devices in the panels', async ({ page }) => {
    const card = await enter(page, 'list');
    await card.locator('.open-filters').click();
    await listen(page);
    await card.locator('[data-focus="f:wifi"]').click();
    expect(await said(page)).toContain('13 of 24 devices');
    await card.locator('input').fill('nothing');
    await page.clock.runFor(500);
    expect(await said(page)).toContain('No match');
    await card.locator('.filters .reset').click();
    expect(await said(page)).toContain('24 of 24 devices');
  });

  test('position among the matches', async ({ page }) => {
    const card = await enter(page, 'search');
    await listen(page);
    await card.locator('[data-focus=next]').click();
    const text = await said(page);
    expect(text).toContain('Library repeater');
    expect(text).toMatch(/2 (of|\/) 4/);
  });

  test('everything reset', async ({ page }) => {
    const card = await enter(page, 'filter');
    await listen(page);
    await card.locator('[data-focus=clear]').click();
    expect(await said(page)).toContain('24 of 24 devices');
  });
});

test('A11Y-17: live values are not announced', async ({ page }) => {
  for (const name of ['list', 'filter', 'filter panel', 'details'] as const) {
    const card = await enter(page, name);
    await listen(page);
    await changeMesh(card, (home) => {
      for (const [n, client] of home.mesh_nodes.flatMap(({ clients }) => clients).entries()) {
        client.cur_rx_kbps = n * 1000;
        if (client.signal_strength) client.signal_strength = n % 2 ? -50 : -85;
      }
    });
    await page.clock.runFor(61_000);
    expect(await heard(page), name).toEqual([]);
  }
});

test('A11Y-19: selected devices and matches are exposed', async ({ page }) => {
  const card = await enter(page, 'search');
  await expect(card.locator('.row.selected button.main')).toHaveAttribute('aria-current', 'true');
  await expect(card.locator('[aria-current=true]')).toHaveCount(1);
  for (const button of await card.locator('.row.match button.main').all()) {
    await expect(button).toHaveAccessibleName(/Search match/);
  }
});

test('A11Y-19 USE-9: the details say in words what the warning icon means', async ({ page }) => {
  const card = await enter(page, 'list');
  for (const [device, text] of [
    ['Garden repeater', 'Offline'],
    ['Pond pump', 'Offline'],
    ['Old phone', 'No connection reported'],
  ] as const) {
    await row(card, device).click();
    await expect(card.locator('dialog.details')).toContainText(text);
    await page.keyboard.press('Escape');
  }
});

test('A11Y-20: every field has a visible label', async ({ page }) => {
  const card = await enter(page, 'filter panel');
  const missing = await card.evaluate((host) => {
    const root = host.shadowRoot as ShadowRoot;
    return [...root.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input, select')]
      .filter((field) => {
        const id = field.getAttribute('aria-labelledby');
        const label = field.labels?.[0] ?? (id ? root.getElementById(id) : null);
        return !label?.checkVisibility() || label.matches('.sr') || !label.textContent?.trim();
      })
      .map((field) => field.outerHTML.slice(0, 80));
  });
  expect(missing).toEqual([]);
});

test('A11Y-22: the card says which language it uses', async ({ page }) => {
  const card = await enter(page, 'list');
  const inside = (selector: string) =>
    card.locator(selector).evaluate((element) => element.closest('[lang]')?.getAttribute('lang'));
  await change(card, (element) => element.setConfig({ language: 'de' }));
  expect(await inside('header')).toBe('de');
  expect(await inside('dialog.filters')).toBe('de');
  // A language without a translation: English, with English dates.
  await change(card, (element) => element.setConfig({ language: 'fr' }));
  expect(await inside('header')).toBe('en');
  await setSensor(card, {
    state: 'unavailable',
    attributes: {},
    last_changed: '2026-01-14T13:30:00Z',
  });
  await expect(card.locator('.message.warn')).toContainText('Jan');
});

test('A11Y-22: a right-to-left page does not turn the card around', async ({ page }) => {
  const card = await enter(page, 'list');
  await page.evaluate(() => {
    document.documentElement.dir = 'rtl';
  });
  expect(
    await card.locator('header').evaluate((element) => getComputedStyle(element).direction),
  ).toBe('ltr');
});

test('USE-5: messages say what to do next', async ({ page }) => {
  const expected: [StateName, RegExp][] = [
    ['no new data', /No new data since .*last known state/],
    ['no new data, time unknown', /No new data\. .*last known state/],
    ['nothing passes the filters', /Change or clear/],
    ['no match', /No match/],
    ['no sensor', /administrator can install it/],
    ['sensor not ready', /has no data right now/],
    ['unknown sensor', /sensor\.other was not found/],
    ['no mesh', /Choose the topology sensor/],
  ];
  for (const [name, text] of expected) {
    const card = await enter(page, name);
    await expect.soft(card.locator('ha-card'), name).toContainText(text, { timeout: 500 });
  }
  const card = await enter(page, 'sensor not ready');
  await expect(card).not.toContainText('No mesh found');
});

test('USE-4: works without any option', async ({ page }) => {
  const card = await enter(page, 'list');
  await change(card, (element) => element.setConfig({}));
  await expect(card.locator('li')).toHaveCount(25);
  await expect(card.locator('.message.warn, .empty')).toHaveCount(0);
});

test('USE-3: what a tooltip says is also available without a mouse', async ({ page }) => {
  const card = await enter(page, 'list');
  const titles = await card.evaluate((host) =>
    [...(host.shadowRoot?.querySelectorAll<HTMLElement>('[title]') ?? [])]
      .filter((element) => element.checkVisibility())
      .filter((element) => {
        const text = (element.getAttribute('aria-label') ?? element.textContent ?? '').trim();
        return text !== element.title;
      })
      .map((element) => element.title),
  );
  expect(titles).toEqual([]);
  // The names of the icon buttons are the headings of what they open.
  await card.locator('.open-filters').click();
  await expect(card.locator('dialog.filters h2')).toHaveText('Search and filter');
});

test('A11Y-12: every colour has a number, a text or a shape next to it', async ({ page }) => {
  const card = await enter(page, 'list');
  const alone = await card.evaluate((host) => {
    const root = host.shadowRoot as ShadowRoot;
    return [
      ...[...root.querySelectorAll('.link')].filter(
        (link) =>
          !link.querySelector('.signal')?.textContent?.trim() || !link.querySelector('.bars i'),
      ),
      ...[...root.querySelectorAll('.message, .problem')].filter(
        (part) => !part.textContent?.trim(),
      ),
    ].map((element) => element.outerHTML.slice(0, 100));
  });
  expect(alone).toEqual([]);
});
