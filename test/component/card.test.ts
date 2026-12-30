import { expect, it } from 'vitest';
import { WifiTreeCard } from '../../src/wifi-tree-card';

it('shows its title and rejects a configuration that is none', async () => {
  const card = document.createElement('wifi-tree-card') as WifiTreeCard;
  card.setConfig({});
  card.hass = { states: {}, language: 'en' };
  document.body.append(card);
  await card.updateComplete;
  expect(card).toBeInstanceOf(WifiTreeCard);
  expect(card.shadowRoot?.querySelector('h2')?.textContent).toBe('Wi-Fi mesh');
  expect(() => card.setConfig(null)).toThrow('mapping');
  card.remove();
});
