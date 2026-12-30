import { expect, test } from '@playwright/test';
import { open } from './home-assistant';

for (const [language, title] of [
  ['en', 'Wi-Fi mesh'],
  ['de', 'WLAN-Mesh'],
] as const) {
  test(`I18N-1: the card loads in Home Assistant (${language})`, async ({ page }) => {
    await open(page, 'viewer', '/wifi-mesh', language);
    await expect(page.locator('wifi-tree-card h2')).toHaveText(title);
  });
}
