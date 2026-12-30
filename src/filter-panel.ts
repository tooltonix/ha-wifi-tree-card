import { html, type TemplateResult } from 'lit';
import type { Texts } from './i18n';
import { BAND_FILTERS, type Filter } from './model/filters';
import type { Band } from './model/types';
import { renderDropdown, renderToggles, type Toggle } from './shared/fields';
import { type PanelContext, renderPanel } from './shared/panel';
import type { Choice } from './shared/search';

export interface FilterContext extends PanelContext {
  i18n: Texts;
  query: string;
  filters: ReadonlySet<Filter>;
  counts: Record<Filter, number>;
  /** The bands that occur. */
  bands: Band[];
  parents: Choice[];
  areas: Choice[];
  /** The chosen ones. Null: all. */
  parent: string | null;
  area: string | null;
  /** An entry of the problems filters the tree. A choice here replaces it. */
  problemOpen: boolean;
  search(query: string): void;
  toggle(filter: Filter): void;
  chooseParent(parent: string | null): void;
  chooseArea(area: string | null): void;
}

export function renderFilters(ctx: FilterContext): TemplateResult {
  const { t, plural, number } = ctx.i18n;
  const toggles = (filters: Filter[]): Toggle[] =>
    filters.map((filter) => ({
      id: filter,
      label: plural(`filter_${filter}`, ctx.counts[filter]),
      on: ctx.filters.has(filter),
      empty: ctx.counts[filter] === 0,
      toggle: () => ctx.toggle(filter),
    }));
  return renderPanel(
    ctx,
    'filters',
    t('search_filter'),
    ctx.problemOpen ? t('replaces_problem') : null,
    html`<search>
      <label for="search">${t('search_label')}</label>
      <input
        id="search"
        type="search"
        data-focus="search"
        autocomplete="off"
        enterkeyhint="search"
        placeholder=${t('search')}
        .value=${ctx.query}
        @input=${(event: InputEvent) => ctx.search((event.target as HTMLInputElement).value)}
        @keydown=${(event: KeyboardEvent) => {
          if (event.key !== 'Enter' || event.isComposing) return;
          // Otherwise the same key press would also activate the device that gets the focus.
          event.preventDefault();
          ctx.show();
        }}
      />
      ${renderDropdown({
        name: 'parent',
        label: t('by_parent'),
        all: t('all_parent'),
        choices: ctx.parents,
        chosen: ctx.parent,
        number,
        choose: ctx.chooseParent,
      })}
      ${renderDropdown({
        name: 'area',
        label: t('by_area'),
        all: t('all_area'),
        choices: ctx.areas,
        chosen: ctx.area,
        number,
        choose: ctx.chooseArea,
      })}
      ${renderToggles(
        'link',
        t('by_link'),
        toggles(['lan', 'wifi', ...ctx.bands.map((band) => BAND_FILTERS[band])]),
      )}
      ${renderToggles('state', t('by_state'), toggles(['weak', 'offline']))}
    </search>`,
  );
}
