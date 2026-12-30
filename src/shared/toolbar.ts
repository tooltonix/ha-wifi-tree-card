/** A round button in the header, with a number. */
import { html, nothing, type TemplateResult } from 'lit';

export function renderTool(tool: {
  name: string;
  icon: string;
  label: string;
  /** The number on the button. 0: none. */
  count: number;
  /** What the number means, for screen readers. */
  description: string | null;
  on: boolean;
  number: (value: number) => string;
  run: () => void;
}): TemplateResult {
  const { name, label, count, description } = tool;
  // The number is outside the button, because it is a description and not part of the name.
  return html`<div class="tool">
    <button
      type="button"
      class="open-${name} ${tool.on ? 'on' : ''}"
      data-focus="open-${name}"
      aria-label=${label}
      title=${label}
      aria-haspopup="dialog"
      aria-describedby=${description === null ? nothing : `${name}-count`}
      @click=${tool.run}
    >
      <ha-icon .icon=${tool.icon} aria-hidden="true"></ha-icon>
    </button>
    ${count > 0 ? html`<span class="badge" aria-hidden="true">${tool.number(count)}</span>` : nothing}
    ${description === null ? nothing : html`<span id="${name}-count" hidden>${description}</span>`}
  </div>`;
}
