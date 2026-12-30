import { css, html, LitElement, nothing } from 'lit';
import { pageLanguage, parseConfig } from './config';
import type { HomeAssistant } from './ha/types';
import { localizer } from './i18n';

/** Only a frame so far. The content follows in the next versions. */
export class WifiTreeCard extends LitElement {
  static override properties = { hass: { attribute: false } };

  declare hass: HomeAssistant | undefined;

  setConfig(config: unknown): void {
    parseConfig(config);
  }

  getCardSize(): number {
    return 3;
  }

  protected override render() {
    if (!this.hass) return nothing;
    const { language, t } = localizer(this.hass.locale?.language ?? this.hass.language ?? 'en');
    return html`<ha-card lang=${language}>
      <h2>${t('title')}</h2>
      <p>${t('no_sensor')}</p>
    </ha-card>`;
  }

  static override styles = css`
    ha-card {
      display: block;
      padding: 16px;
      color: var(--primary-text-color, #212121);
    }
    h2 {
      margin: 0;
      font-size: 20px;
      font-weight: 500;
      line-height: 1.4;
    }
    p {
      margin: 8px 0 0;
    }
  `;
}

if (!customElements.get('wifi-tree-card')) {
  customElements.define('wifi-tree-card', WifiTreeCard);
  const registry = window as unknown as { customCards?: unknown[] };
  registry.customCards ??= [];
  registry.customCards.push({
    type: 'wifi-tree-card',
    name: 'WiFi Tree Card',
    // Read when the picker opens. The page has its language by then.
    get description() {
      return localizer(pageLanguage()).t('card_description');
    },
  });
}
