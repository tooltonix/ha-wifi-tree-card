import { html, nothing, type TemplateResult } from 'lit';
import type { Texts } from './i18n';
import { renderToggles, type Toggle } from './shared/fields';
import { renderSurface } from './shared/panel';
import type { View } from './view';

export interface ViewContext {
  i18n: Texts;
  view: View;
  /** Something differs from the configuration. */
  changed: boolean;
  announcement: string;
  choose<Key extends keyof View>(key: Key, value: View[Key]): void;
  reset(): void;
  close(): void;
}

export function renderView(ctx: ViewContext): TemplateResult {
  const { i18n, view, changed } = ctx;
  const { t } = i18n;
  const flag = (key: 'group_by_connection' | 'show_wifi_standard', label: string): Toggle => ({
    id: key,
    label,
    on: view[key],
    empty: false,
    toggle: () => ctx.choose(key, !view[key]),
  });
  const byIp = view.sort_by === 'ip';
  return renderSurface({
    name: 'view',
    title: t('view'),
    closeLabel: t('close'),
    close: () => ctx.close(),
    note: null,
    body: html`${renderToggles('order', t('view_order'), [
      flag('group_by_connection', t('view_group')),
      {
        id: 'sort_by',
        label: t('view_ip'),
        on: byIp,
        empty: false,
        toggle: () => ctx.choose('sort_by', byIp ? 'name' : 'ip'),
      },
    ])}
    ${renderToggles('rows', t('view_rows'), [flag('show_wifi_standard', t('view_standard'))])}`,
    foot: html`<div class="sr" role="status">${ctx.announcement}</div>
      <div class="result">${t('view_note')}</div>
      <button
        type="button"
        class="show"
        data-focus="view-reset"
        aria-disabled=${changed ? nothing : 'true'}
        @click=${() => changed && ctx.reset()}
      >
        <span>${t('view_reset')}</span>
      </button>`,
  });
}
