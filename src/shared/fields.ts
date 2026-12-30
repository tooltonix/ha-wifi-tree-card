/** Controls of a panel: a dropdown, and choices that can be on or off. */
import { css, html, nothing, type TemplateResult } from 'lit';
import type { Choice } from './search';

/** An empty value stands for entries without one, so "all" needs a value of its own. */
const ALL = '*';

export function renderDropdown(options: {
  name: string;
  label: string;
  /** The text of the first choice, which filters nothing. */
  all: string;
  choices: Choice[];
  /** Null: all. */
  chosen: string | null;
  number: (value: number) => string;
  choose: (value: string | null) => void;
}): TemplateResult {
  const { name, chosen } = options;
  return html`<h3 id="by-${name}">${options.label}</h3>
    <div class="dropdown ${chosen === null ? '' : 'on'}">
      <select
        data-focus="d:${name}"
        aria-labelledby="by-${name}"
        @change=${(event: Event) => {
          const { value } = event.target as HTMLSelectElement;
          options.choose(value === ALL ? null : value);
        }}
      >
        <option value=${ALL} .selected=${chosen === null}>${options.all}</option>
        ${options.choices.map(
          ({ value, label, count }) => html`<option
            value=${value}
            .selected=${chosen === value}
            ?disabled=${count === 0 && chosen !== value}
          >
            ${label} (${options.number(count)})
          </option>`,
        )}
      </select>
      <ha-icon icon="mdi:chevron-down" aria-hidden="true"></ha-icon>
    </div>`;
}

export interface Toggle {
  id: string;
  label: string;
  on: boolean;
  /** A tap would leave nothing. */
  empty: boolean;
  toggle: () => void;
}

export function renderToggles(name: string, label: string, toggles: Toggle[]): TemplateResult {
  return html`<h3 id="by-${name}">${label}</h3>
    <div role="group" aria-labelledby="by-${name}">
      ${toggles.map(({ id, label: text, on, empty, toggle }) => {
        // Not `disabled`, because that would take the focus away from the one just switched off.
        const off = empty && !on;
        return html`<button
          type="button"
          class="filter"
          data-focus="f:${id}"
          aria-pressed=${on ? 'true' : 'false'}
          aria-disabled=${off ? 'true' : nothing}
          @click=${() => off || toggle()}
        >
          <ha-icon
            .icon=${on ? 'mdi:checkbox-marked' : 'mdi:checkbox-blank-outline'}
            aria-hidden="true"
          ></ha-icon>
          <span>${text}</span>
        </button>`;
      })}
    </div>`;
}

export const fieldStyles = css`
  .panel label,
  .panel h3 {
    display: block;
    margin: 16px 0 4px;
    font-size: 14px;
    font-weight: 500;
    line-height: 1.43;
    color: var(--secondary-text-color, #5f6368);
  }
  .panel label {
    margin-top: 0;
  }
  input,
  select {
    box-sizing: border-box;
    width: 100%;
    min-height: 44px;
    margin: 0;
    padding: 0 12px;
    border: 1px solid var(--secondary-text-color, #5f6368);
    border-radius: 12px;
    font: inherit;
    /* Phones zoom in on smaller text. */
    font-size: 16px;
    color: inherit;
    background: var(--card-background-color, #fff);
  }
  input::placeholder {
    color: var(--secondary-text-color, #5f6368);
    opacity: 1;
  }
  input:focus-visible,
  select:focus-visible {
    outline: 2px solid var(--tc-accent);
    outline-offset: 2px;
  }
  .dropdown {
    position: relative;
  }
  .dropdown select {
    appearance: none;
    padding-right: 40px;
    text-overflow: ellipsis;
    cursor: pointer;
  }
  .dropdown ha-icon {
    position: absolute;
    top: 10px;
    right: 10px;
    pointer-events: none;
  }
  .dropdown.on select {
    border-color: var(--tc-accent);
    box-shadow: inset 0 0 0 1px var(--tc-accent);
  }
  .filter {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    min-height: 44px;
    font-size: 14px;
    text-align: left;
  }
  .filter[aria-pressed='true'] ha-icon {
    color: var(--tc-accent);
  }
  .filter[aria-disabled='true'] {
    cursor: default;
  }
  /* Not the button itself: its focus outline has to stay visible. */
  .filter[aria-disabled='true'] > * {
    opacity: 0.5;
  }
`;
