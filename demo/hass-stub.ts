/** A fake Home Assistant, for development. Everything in it is invented. */
import '../src/wifi-tree-card';
import type { HomeAssistant } from '../src/ha/types';

class StubCard extends HTMLElement {
  connectedCallback(): void {
    this.style.background = 'var(--card-background-color)';
    this.style.borderRadius = '12px';
    this.style.border = '1px solid var(--divider-color)';
  }
}
customElements.define('ha-card', StubCard);

const params = new URLSearchParams(location.search);
const language = params.get('lang') ?? 'en';
document.documentElement.dataset.theme = params.get('theme') ?? 'light';
document.documentElement.lang = language;

const card = document.createElement('wifi-tree-card') as HTMLElement & {
  hass: HomeAssistant;
  setConfig(config: unknown): void;
};
card.setConfig({ type: 'custom:wifi-tree-card' });
card.hass = { states: {}, locale: { language } };
document.getElementById('frame')?.append(card);
