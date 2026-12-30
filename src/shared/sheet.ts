/** Details of one entry in a dialog, a bottom sheet on phones. */
import { css, html, nothing, type TemplateResult } from 'lit';

export interface SheetAction {
  icon: string;
  label: string;
  run: () => void;
}

export function renderSheet(sheet: {
  title: string;
  subtitle: string;
  closeLabel: string;
  close: () => void;
  warnings: string[];
  /** Name and value. Without a value, the line is left out. `wide` puts the value below the name. */
  facts: [name: string, value: string | TemplateResult | null, wide?: boolean][];
  actions: SheetAction[];
}): TemplateResult {
  return html`<div class="sheet">
    <div class="head">
      <div class="heading">
        <h2 id="details-title">${sheet.title}</h2>
        <div class="time">${sheet.subtitle}</div>
      </div>
      <button type="button" class="close" aria-label=${sheet.closeLabel} @click=${sheet.close}>
        <ha-icon icon="mdi:close" aria-hidden="true"></ha-icon>
      </button>
    </div>
    ${sheet.warnings.map(
      (text) => html`<p class="message warn">
        <ha-icon icon="mdi:alert" aria-hidden="true"></ha-icon><span>${text}</span>
      </p>`,
    )}
    <dl>
      ${sheet.facts.map(([name, value, wide]) =>
        value === null
          ? nothing
          : html`<div class=${wide ? 'wide' : nothing}>
              <dt>${name}</dt>
              <dd>${value}</dd>
            </div>`,
      )}
    </dl>
    <div class="actions">
      ${sheet.actions.map(
        ({ icon, label, run }) => html`<button type="button" class="action" @click=${run}>
          <ha-icon .icon=${icon} aria-hidden="true"></ha-icon>${label}
        </button>`,
      )}
    </div>
  </div>`;
}

export const sheetStyles = css`
  .details {
    box-sizing: border-box;
    width: min(420px, calc(100vw - 32px));
    max-height: 85vh;
    padding: 0;
    border: 0;
    border-radius: 16px;
    overflow: auto;
    overscroll-behavior: contain;
    color: var(--primary-text-color, #212121);
    background-color: Canvas;
    background-image: var(--tc-dialog);
  }
  .details::backdrop {
    background: rgb(0 0 0 / 45%);
  }
  .sheet {
    padding: 16px;
  }
  .head {
    display: flex;
    align-items: flex-start;
    gap: 8px;
  }
  .head h2 {
    overflow-wrap: anywhere;
  }
  .close {
    flex: 0 0 44px;
    height: 44px;
    margin: -8px -8px 0 0;
  }
  dl {
    margin: 8px 0;
    font-size: 14px;
  }
  dl div {
    display: flex;
    gap: 12px;
    padding: 8px;
    border-bottom: 1px solid var(--divider-color, #c7c7c7);
    line-height: 1.43;
  }
  dl .wide {
    flex-direction: column;
    gap: 4px;
  }
  dt {
    flex: 0 0 45%;
    color: var(--secondary-text-color, #5f6368);
  }
  dd {
    flex: 1;
    min-width: 0;
    margin: 0;
    overflow-wrap: anywhere;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .action {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 44px;
    padding: 0 16px;
    border-radius: 22px;
    background: color-mix(in srgb, var(--primary-color, #03a9f4) 16%, transparent);
    --mdc-icon-size: 18px;
  }
  /* A bottom sheet on phones. */
  @media (max-width: 600px) {
    .details {
      width: 100vw;
      max-width: 100vw;
      margin: auto 0 0;
      border-radius: 16px 16px 0 0;
    }
    .sheet {
      padding-bottom: calc(16px + env(safe-area-inset-bottom));
    }
  }
  @media (forced-colors: active) {
    .details,
    .action {
      border: 1px solid CanvasText;
    }
  }
`;
