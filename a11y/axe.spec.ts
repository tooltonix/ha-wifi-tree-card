import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

for (const theme of ['light', 'dark']) {
  for (const language of ['en', 'de']) {
    test(`axe finds nothing (${theme}, ${language})`, async ({ page }) => {
      await page.goto(`/?theme=${theme}&lang=${language}`);
      await page.locator('wifi-tree-card h2').waitFor();
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .setLegacyMode()
        .analyze();
      expect(violations.map(({ id, nodes }) => [id, nodes[0]?.html])).toEqual([]);
    });
  }
}
