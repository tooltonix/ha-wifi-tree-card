import { html, LitElement, nothing, type PropertyValues } from 'lit';
import { type CardConfig, pageLanguage, parseConfig } from './config';
import { detailsStyles, renderDetails } from './details';
import { configForm } from './editor';
import { renderFilters } from './filter-panel';
import { type DeviceInfo, readRegistry } from './ha/registry';
import type { HomeAssistant } from './ha/types';
import { localizer, type Texts } from './i18n';
import { countConnected, listStyles, renderList } from './list';
import { allEntries, buildTree, pathTo, withPaths } from './model/build-tree';
import {
  applyFilters,
  BAND_FILTERS,
  countFilters,
  FILTERS,
  type Filter,
  searchTexts,
  withFilter,
} from './model/filters';
import { findProblems, type Problem, type ProblemKind } from './model/problems';
import type { Band, Mesh, MeshNode, MeshTree } from './model/types';
import { explain, problemStyles, renderProblems } from './problem-panel';
import { Announcer } from './shared/announcer';
import { cardStyles } from './shared/card-styles';
import { fieldStyles } from './shared/fields';
import { FocusKeeper } from './shared/focus';
import { type PanelContext, panelStyles } from './shared/panel';
import { releasePage, showModal } from './shared/scroll-lock';
import { type Choice, choices, search } from './shared/search';
import { sheetStyles } from './shared/sheet';
import { renderTool } from './shared/toolbar';
import { treeStyles } from './shared/tree-styles';
import { createSource, type SourceState } from './sources/source';
import { chooseView, readView, saveView, type View, watchView } from './view';
import { renderView } from './view-panel';

type PanelName = 'filters' | 'problems' | 'view';

/** Its height in px. It stays on top of the scrolling page. */
const DASHBOARD_HEADER = 56;
const BANDS: Band[] = ['2.4', '5', '6'];
const NO_COUNTS = Object.fromEntries(FILTERS.map((filter) => [filter, 0])) as Record<
  Filter,
  number
>;

export class WifiTreeCard extends LitElement {
  static override properties = {
    hass: { attribute: false },
    preview: { attribute: false },
    revision: { state: true },
  };

  declare hass: HomeAssistant | undefined;
  /** Set by Home Assistant while the dashboard is edited. */
  declare preview: boolean | undefined;
  declare revision: number;

  private config: CardConfig = parseConfig({});
  private chosenView: Partial<View> = {};
  private unwatchView = () => {};
  private i18n: Texts = localizer('en');
  private source = createSource(() => this.changed());
  private state: SourceState = { status: 'missing', mesh: null, since: null };
  private tree: MeshTree | null = null;
  private treeKey: unknown[] = [];
  private registry = new Map<string, DeviceInfo>();
  private registryKey: unknown[] = [];

  private readonly collapsed = new Set<string>();
  private openProblem: ProblemKind | null = null;
  private selected: string | null = null;
  private query = '';
  private filters = new Set<Filter>();
  /** Chosen parent and area. Null: all, empty: devices without one. */
  private parent: string | null = null;
  private area: string | null = null;
  /** Expand the branches of all visible devices with the next update. */
  private reveal = false;
  private jump: ReturnType<typeof setTimeout> | undefined;
  private typing: ReturnType<typeof setTimeout> | undefined;

  /** Derived from the tree, the filters and the search. The box is not among the nodes. */
  private nodes: MeshNode[] = [];
  private problems: Problem[] = [];
  private parents: Choice[] = [];
  private areas: Choice[] = [];
  private bands: Band[] = [];
  private counts = NO_COUNTS;
  private filtered: string[] | null = null;
  private visible: Set<string> | null = null;
  private found: string[] = [];
  private detailsOpen = false;

  private readonly announcer = new Announcer(() => this.changed());
  private readonly focusKeeper = new FocusKeeper(() => this.shadowRoot);
  /** A click only counts as next to the panel if it also began there. */
  private pressedBeside = false;

  constructor() {
    super();
    this.revision = 0;
  }

  setConfig(config: unknown): void {
    const next = parseConfig(config);
    // Otherwise a card with a wrong sensor would keep the mesh of the one before.
    if (next.entity !== this.config.entity) this.source = createSource(() => this.changed());
    this.config = next;
    this.treeKey = [];
    this.changed();
  }

  getCardSize(): number {
    return Math.max(3, 2 + this.nodes.length);
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6, rows: 'auto' };
  }

  static getStubConfig(): Record<string, unknown> {
    return {};
  }

  static getConfigForm() {
    return configForm(pageLanguage());
  }

  override connectedCallback(): void {
    super.connectedCallback();
    const use = (view: Partial<View>) => {
      this.chosenView = view;
      this.changed();
    };
    this.unwatchView = watchView(use);
    // Home Assistant can bring back a card from before the last choice.
    use(readView());
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.unwatchView();
    // A dialog that leaves the page open comes back without its backdrop, in the middle of the card.
    this.detailsOpen = false;
    this.detailsDialog?.close();
    this.openedPanel?.close();
    releasePage();
    clearTimeout(this.jump);
    clearTimeout(this.typing);
    this.announcer.stop();
  }

  private get detailsDialog(): HTMLDialogElement | null | undefined {
    return this.shadowRoot?.querySelector<HTMLDialogElement>('dialog.details');
  }

  /**
   * The panel on the screen. Which one is open is only known to the dialogs themselves, so no
   * update can open one again.
   */
  private get openedPanel(): HTMLDialogElement | null | undefined {
    return this.shadowRoot?.querySelector<HTMLDialogElement>('dialog.panel[open]');
  }

  /** Whoever edits the card has to see what the configuration does. */
  private get view(): View {
    return this.preview ? this.config : { ...this.config, ...this.chosenView };
  }

  private changed(): void {
    this.revision++;
  }

  protected override shouldUpdate(changed: PropertyValues): boolean {
    if (changed.has('revision') || changed.has('preview')) return true;
    const before = changed.get('hass') as HomeAssistant | undefined;
    const after = this.hass;
    if (!before || !after) return true;
    if (
      before.devices !== after.devices ||
      before.entities !== after.entities ||
      before.areas !== after.areas ||
      before.language !== after.language ||
      before.locale?.language !== after.locale?.language ||
      before.locale?.time_format !== after.locale?.time_format ||
      before.user?.is_admin !== after.user?.is_admin
    ) {
      return true;
    }
    const { status, mesh, since } = this.source.read(after, this.config.entity);
    return status !== this.state.status || mesh !== this.state.mesh || since !== this.state.since;
  }

  protected override willUpdate(): void {
    const hass = this.hass;
    if (!hass || !this.isConnected) return;
    this.focusKeeper.remember();
    this.i18n = localizer(
      this.config.language ?? hass.locale?.language ?? hass.language ?? 'en',
      hass.locale?.time_format,
    );
    const { status } = this.state;
    this.state = this.source.read(hass, this.config.entity);
    this.updateRegistry(hass);
    this.updateTree(this.state.mesh);
    this.forgetSelected();
    this.derive();
    if (status !== this.state.status && this.state.mesh) this.sayStatus(status);
  }

  /** Here and not in the visible message, which nobody hears behind an open dialog. */
  private sayStatus(before: SourceState['status']): void {
    if (this.state.status === 'unavailable') this.announcer.say(this.outdatedText);
    else if (before === 'unavailable') this.announcer.say(this.i18n.t('back'));
  }

  private updateRegistry(hass: HomeAssistant): void {
    const key = [hass.devices, hass.entities, hass.areas];
    if (key.every((value, index) => value === this.registryKey[index]) && this.registry.size > 0) {
      return;
    }
    this.registryKey = key;
    this.registry = readRegistry(hass);
  }

  /** The tree only depends on the mesh, the sort locale and the options. */
  private updateTree(mesh: Mesh | null): void {
    const { locale } = this.i18n;
    const { sort_by: sortBy, group_by_connection: grouped } = this.view;
    const key = [mesh, locale, sortBy, grouped];
    if (key.every((value, index) => value === this.treeKey[index])) return;
    this.treeKey = key;
    if (!mesh) {
      this.tree = null;
      this.nodes = [];
      return;
    }
    const shown = this.config.show_offline
      ? mesh.nodes
      : mesh.nodes.filter(({ kind, online }) => kind !== 'device' || online === true);
    this.tree = buildTree({ nodes: shown }, { locale, sortBy, grouped });
    this.nodes = allEntries(this.tree)
      .map(({ node }) => node)
      .filter(({ kind }) => kind !== 'box');
  }

  private forgetSelected(): void {
    // Not the mesh: the card may hide what went offline.
    if (this.tree && allEntries(this.tree).some(({ node }) => node.id === this.selected)) return;
    // Closing returns the focus to the row, which is gone too.
    if (this.detailsOpen) this.focusKeeper.remember(`m:${this.selected}`);
    this.detailsOpen = false;
    // Without a mesh the selection waits: the sensor may only be missing for a moment.
    if (this.state.mesh) this.selected = null;
  }

  private infoOf(node: MeshNode): DeviceInfo | undefined {
    return node.mac === null ? undefined : this.registry.get(node.mac);
  }

  private derive(): void {
    const { tree, nodes } = this;
    if (!tree) {
      this.problems = [];
      this.filtered = this.visible = null;
      this.found = [];
      return;
    }
    const { thresholds, report_wifi_repeaters: wifiRepeaters } = this.config;
    const { t, locale } = this.i18n;
    this.problems = findProblems(tree, nodes, { thresholds, wifiRepeaters });
    const problem = this.problems.find(({ kind }) => kind === this.openProblem);
    // A solved problem no longer filters.
    if (!problem) this.openProblem = null;

    this.bands = BANDS.filter((band) =>
      nodes.some(({ links }) => links.some((link) => link.band === band)),
    );
    // Its button is gone, so nobody could switch it off.
    for (const band of BANDS) {
      if (!this.bands.includes(band)) this.filters.delete(BAND_FILTERS[band]);
    }

    const parentOf = ({ parent }: MeshNode): string => parent ?? '';
    const areaOf = (node: MeshNode): string => this.infoOf(node)?.area ?? '';
    // A parent or area that no longer exists does not filter.
    if (!nodes.some((node) => parentOf(node) === this.parent)) this.parent = null;
    if (!nodes.some((node) => areaOf(node) === this.area)) this.area = null;
    const below = (node: MeshNode): boolean =>
      this.parent === null || parentOf(node) === this.parent;
    const inside = (node: MeshNode): boolean => this.area === null || areaOf(node) === this.area;
    const pass = (some: MeshNode[]): MeshNode[] => applyFilters(some, this.filters, thresholds);

    // Each number says what is left after a tap, so it counts with all the other filters.
    const names = new Map(this.state.mesh?.nodes.map(({ id, name }) => [id, name]));
    this.parents = choices(
      nodes,
      parentOf,
      (id) => names.get(id) ?? t('loose'),
      (group) => pass(group.filter(inside)).length,
      locale,
    );
    this.areas = choices(
      nodes,
      areaOf,
      (area) => area || t('no_area'),
      (group) => pass(group.filter(below)).length,
      locale,
    );
    const chosen = nodes.filter((node) => below(node) && inside(node));
    this.counts = countFilters(chosen, this.filters, thresholds);

    if (!problem && this.parent === null && this.area === null && this.filters.size === 0) {
      this.filtered = this.visible = null;
    } else {
      // An open problem and the filters replace each other.
      const rest = problem ? problem.findings.map(({ node }) => node) : pass(chosen);
      this.filtered = rest.map(({ id }) => id);
      this.visible = withPaths(tree, this.filtered);
      if (this.reveal) for (const id of this.visible) this.collapsed.delete(id);
    }
    this.reveal = false;
    this.found = this.find();
  }

  /** The search looks at what the filters leave. */
  private find(): string[] {
    const left = this.filtered && new Set(this.filtered);
    return search(
      left ? this.nodes.filter(({ id }) => left.has(id)) : this.nodes,
      (node) => {
        const info = this.infoOf(node);
        return [...searchTexts(node), info?.name, info?.area, info?.model];
      },
      this.query,
    ).map(({ id }) => id);
  }

  protected override updated(): void {
    const dialog = this.detailsDialog;
    if (dialog && dialog.open !== this.detailsOpen) {
      if (this.detailsOpen) showModal(dialog);
      else dialog.close();
    }
    releasePage();
    this.focusKeeper.restore();
  }

  /**
   * The browser scrolls a control into the window if it is outside, but it does not notice the bar
   * at the bottom of the card and the header of the dashboard.
   */
  private onFocus(event: Event): void {
    const target = event.target as HTMLElement;
    if (!target.matches(':is(.main, .chevron, .tool button):focus-visible')) return;
    const { top, bottom } = target.getBoundingClientRect();
    const bar = this.shadowRoot?.querySelector('.selection')?.getBoundingClientRect();
    const covered = bar !== undefined && bottom > bar.top && top < bar.bottom;
    if (covered || top < DASHBOARD_HEADER) target.scrollIntoView({ block: 'center' });
  }

  private toggle(id: string): void {
    if (!this.collapsed.delete(id)) this.collapsed.add(id);
    this.changed();
  }

  private sayResult(): void {
    this.derive();
    this.announcer.say(this.resultText);
  }

  private filterChanged(): void {
    this.selected = null;
    this.reveal = true;
    this.sayResult();
  }

  private toggleProblem(kind: ProblemKind): void {
    const open = this.openProblem === kind;
    this.clear();
    if (!open) this.openProblem = kind;
    this.filterChanged();
  }

  private resetFilters(): void {
    this.filters.clear();
    this.parent = null;
    this.area = null;
  }

  private toggleFilter(filter: Filter): void {
    if (!this.filters.delete(filter)) this.filters = withFilter(this.filters, filter);
    this.openProblem = null;
    this.filterChanged();
  }

  private pathIds(id: string): string[] {
    return this.tree ? pathTo(this.tree, id).map((node) => node.id) : [];
  }

  private select(id: string): void {
    for (const above of this.pathIds(id)) this.collapsed.delete(above);
    this.selected = id;
    this.changed();
  }

  private rowOf(id: string): HTMLElement | null | undefined {
    return this.shadowRoot?.querySelector<HTMLElement>(`[data-focus="m:${CSS.escape(id)}"]`);
  }

  private async showDevice(id: string): Promise<void> {
    this.select(id);
    await this.focusRow(id);
  }

  private async focusRow(id: string): Promise<void> {
    await this.updateComplete;
    const row = this.rowOf(id);
    row?.focus({ preventScroll: true });
    row?.scrollIntoView({ block: 'center' });
  }

  /** Selects a match. The focus stays where it is. */
  private showMatch(id: string | undefined, delay: number): void {
    clearTimeout(this.jump);
    if (id === undefined) {
      this.selected = null;
      this.changed();
      return;
    }
    this.select(id);
    this.jump = setTimeout(() => this.rowOf(id)?.scrollIntoView({ block: 'nearest' }), delay);
  }

  private setQuery(query: string): void {
    this.query = query;
    if (query.trim()) this.openProblem = null;
    this.derive();
    // The page must not jump with every letter.
    this.showMatch(this.found[0], 400);
    clearTimeout(this.typing);
    this.typing = setTimeout(() => this.sayResult(), 400);
  }

  private nextMatch(): void {
    const matches = this.found;
    if (matches.length === 0) return;
    const current = this.selected === null ? -1 : matches.indexOf(this.selected);
    const next = (current + 1) % matches.length;
    const id = matches[next];
    this.showMatch(id, 0);
    const { t, number } = this.i18n;
    const name = this.nodes.find((node) => node.id === id)?.name ?? '';
    this.announcer.say(
      t('position', { name, count: number(next + 1), total: number(matches.length) }),
    );
  }

  private openPanel(name: PanelName): void {
    const panel = this.shadowRoot?.querySelector<HTMLDialogElement>(`dialog.${name}`);
    if (!panel || panel.open) return;
    showModal(panel);
    // On a touch screen, the keyboard would cover the filters.
    const field = matchMedia('(pointer: coarse)').matches ? null : panel.querySelector('input');
    (field ?? panel.querySelector('h2'))?.focus();
  }

  private closePanel(): void {
    const name = this.openedPanel?.dataset.name;
    this.openedPanel?.close();
    // Not every browser focuses a button on click, so the dialog cannot always restore it. The
    // button for problems is gone once the last one is solved.
    const button = (kind?: string) =>
      this.shadowRoot?.querySelector<HTMLElement>(`[data-focus="open-${kind}"]`);
    (button(name) ?? button('filters'))?.focus({ preventScroll: true });
  }

  /** Leads from the panel to the current match, or to the first device the filters leave. */
  private async showResult(): Promise<void> {
    const { found, selected } = this;
    const searching = this.query.trim() !== '';
    const id = searching
      ? (found.find((match) => match === selected) ?? found[0])
      : this.filtered?.[0];
    if (id === undefined && (searching || this.filtered)) return;
    clearTimeout(this.jump);
    this.closePanel();
    if (id === undefined) return;
    if (searching) this.select(id);
    else {
      this.reveal = true;
      this.changed();
    }
    await this.focusRow(id);
  }

  private onPanelKey(event: KeyboardEvent): void {
    if (event.key !== 'Escape' || event.isComposing) return;
    // Otherwise the search field would lose its text, or the card would reset everything.
    event.preventDefault();
    event.stopPropagation();
    this.closePanel();
  }

  private get filterCount(): number {
    return (
      this.filters.size +
      [this.parent !== null, this.area !== null, this.query.trim() !== ''].filter(Boolean).length
    );
  }

  private get active(): boolean {
    return this.selected !== null || this.filtered !== null || this.query !== '';
  }

  private openDetails(id: string): void {
    // Not every browser focuses a button on click. The dialog returns the focus to the row.
    this.rowOf(id)?.focus({ preventScroll: true });
    this.selected = id;
    this.detailsOpen = true;
    this.changed();
  }

  private closeDetails(): void {
    // The close event comes late. By then, the details may be open again.
    if (this.detailsDialog?.open) return;
    this.detailsOpen = false;
    this.changed();
  }

  /** Dialogs of Home Assistant would open behind this one, so it closes first. */
  private leaveDetails(next: () => void): void {
    // The close event comes later. An update before it must not open the dialog again.
    this.detailsOpen = false;
    this.detailsDialog?.close();
    next();
  }

  /** The user wants everything back. */
  private reset(): void {
    this.clear();
    this.sayResult();
  }

  private clear(): void {
    clearTimeout(this.jump);
    clearTimeout(this.typing);
    this.selected = null;
    this.query = '';
    this.resetFilters();
    this.openProblem = null;
    this.changed();
  }

  /** From the bar at the bottom, which is gone afterwards. */
  private clearFromBar(): void {
    const origin = this.openProblem ? 'open-problems' : 'open-filters';
    this.focusKeeper.refuge = this.selected ? [`m:${this.selected}`, origin] : [origin];
    this.reset();
  }

  private openDevicePage(deviceId: string): void {
    history.pushState(null, '', `/config/devices/device/${deviceId}`);
    window.dispatchEvent(new CustomEvent('location-changed', { detail: { replace: false } }));
  }

  private onKey(event: KeyboardEvent): void {
    // `detailsOpen` follows only after the dialog has closed.
    if (event.key !== 'Escape' || this.detailsDialog?.open || !this.active) return;
    event.preventDefault();
    event.stopPropagation();
    if ((event.target as Element).closest('.selection')) this.clearFromBar();
    else this.reset();
  }

  private openEntity(entityId: string): void {
    this.dispatchEvent(
      new CustomEvent('hass-more-info', { detail: { entityId }, bubbles: true, composed: true }),
    );
  }

  private get outdatedText(): string {
    const { t, dateTime } = this.i18n;
    const { since } = this.state;
    return since === null ? t('outdated_unknown') : t('outdated', { time: dateTime(since) });
  }

  private message(kind: 'info' | 'warn', text: string) {
    return html`<p class="message ${kind}">
      <ha-icon
        .icon=${kind === 'warn' ? 'mdi:alert' : 'mdi:information-outline'}
        aria-hidden="true"
      ></ha-icon>
      <span>${text}</span>
    </p>`;
  }

  /** What is missing, instead of the list. */
  private empty() {
    const { t } = this.i18n;
    const entity = this.config.entity ?? '';
    switch (this.state.status) {
      case 'no_entity':
      case 'no_mesh':
        return html`<div class="empty"><p>${t(this.state.status, { entity })}</p></div>`;
      case 'missing':
        return html`<div class="empty">
          <p><strong>${t('no_sensor')}</strong></p>
          <p>${t('no_sensor_help')}</p>
        </div>`;
      default:
        return html`<div class="empty"><p>${t('not_ready')}</p></div>`;
    }
  }

  private details(tree: MeshTree) {
    const { i18n, selected } = this;
    const entry = allEntries(tree).find(({ node }) => node.id === selected);
    if (!this.detailsOpen || !entry) return nothing;
    const { node, children } = entry;
    const info = this.infoOf(node);
    const entity = [node.entity, info?.entity].find((id) => id && this.hass?.states[id]);
    return renderDetails({
      i18n,
      thresholds: this.config.thresholds,
      node,
      info,
      above: pathTo(tree, node.id),
      connected: children.length > 0 ? countConnected(entry) : null,
      causes: this.problems.flatMap(({ findings }) =>
        findings
          .filter((finding) => finding.node.id === node.id)
          .map(({ cause }) => explain(i18n, cause)),
      ),
      collapsed: this.collapsed.has(node.id),
      close: () => this.leaveDetails(() => {}),
      toggle: () => this.leaveDetails(() => this.toggle(node.id)),
      moreInfo: entity ? () => this.leaveDetails(() => this.openEntity(entity)) : null,
      devicePage:
        info && this.hass?.user?.is_admin
          ? () => this.leaveDetails(() => this.openDevicePage(info.deviceId))
          : null,
    });
  }

  /** How many devices the search and the filters leave. */
  private get left(): number {
    if (this.query.trim()) return this.found.length;
    return this.filtered?.length ?? this.nodes.length;
  }

  private get resultText(): string {
    return this.left === 0 && this.query.trim() ? this.i18n.t('no_match') : this.countText;
  }

  private get countText(): string {
    const { t, number } = this.i18n;
    return t('filtered', { count: number(this.left), total: number(this.nodes.length) });
  }

  /** Problems come first, because the button only exists if there are any. */
  private tools() {
    const { t, plural, list, number } = this.i18n;
    const problems = this.problems.reduce((sum, { findings }) => sum + findings.length, 0);
    const chosen = this.openProblem !== null;
    const filters = this.filterCount;
    return html`<div class="tools">
      ${
        problems === 0
          ? nothing
          : renderTool({
              name: 'problems',
              icon: chosen ? 'mdi:alert' : 'mdi:alert-outline',
              label: t('problems'),
              count: problems,
              description: list([
                plural('found', problems),
                ...(chosen ? [plural('active', 1)] : []),
              ]),
              on: chosen,
              number,
              run: () => this.openPanel('problems'),
            })
      }
      ${
        this.preview
          ? nothing
          : renderTool({
              name: 'view',
              icon: 'mdi:tune-variant',
              label: t('view'),
              count: 0,
              description: null,
              on: false,
              number,
              run: () => this.openPanel('view'),
            })
      }
      ${renderTool({
        name: 'filters',
        // A funnel, because the lines of filter-variant look like sorting, which is in the view.
        icon: 'mdi:filter-outline',
        label: t('search_filter'),
        count: filters,
        description: filters > 0 ? plural('active', filters) : null,
        on: filters > 0,
        number,
        run: () => this.openPanel('filters'),
      })}
    </div>`;
  }

  /** The position among the matches of the search, and the way to the next one. */
  private nextButton() {
    const { t, number } = this.i18n;
    const current = this.selected === null ? 0 : this.found.indexOf(this.selected) + 1;
    return html`${
      current > 0
        ? html`<b class="count">${number(current)} / ${number(this.found.length)}</b>`
        : nothing
    }
      <button
        type="button"
        data-focus="next"
        aria-label=${t('next_match')}
        @click=${() => this.nextMatch()}
      >
        <ha-icon icon="mdi:chevron-down" aria-hidden="true"></ha-icon>
      </button>`;
  }

  private onPress(event: Event): void {
    this.pressedBeside = event.target === event.currentTarget;
  }

  /** A click on the backdrop hits the dialog itself. */
  private isBeside(event: Event): boolean {
    return this.pressedBeside && event.target === event.currentTarget;
  }

  private panel(name: PanelName, content: unknown) {
    return html`<dialog
      class="panel ${name}"
      data-name=${name}
      aria-labelledby="${name}-title"
      @keydown=${(event: KeyboardEvent) => this.onPanelKey(event)}
      @pointerdown=${(event: Event) => this.onPress(event)}
      @click=${(event: Event) => {
        if (this.isBeside(event)) this.closePanel();
      }}
    >
      ${content}
    </dialog>`;
  }

  private panels() {
    const { i18n, left } = this;
    const { t, plural } = i18n;
    const shared: PanelContext & { i18n: Texts } = {
      i18n,
      labels: { close: t('close'), clear: t('clear'), show: plural('show_devices', left) },
      left,
      result: this.countText,
      announcement: this.announcer.text,
      clear: () => this.reset(),
      close: () => this.closePanel(),
      show: () => void this.showResult(),
    };
    const choose = (name: 'parent' | 'area') => (value: string | null) => {
      this[name] = value;
      this.openProblem = null;
      this.filterChanged();
    };
    return html`${this.panel(
      'problems',
      renderProblems({
        ...shared,
        problems: this.problems,
        open: this.openProblem,
        filtersOn: this.filterCount > 0,
        toggle: (kind) => this.toggleProblem(kind),
        showDevice: (id) => {
          this.closePanel();
          void this.showDevice(id);
        },
      }),
    )}
    ${this.panel(
      'view',
      renderView({
        i18n,
        view: this.view,
        changed: Object.keys(this.chosenView).length > 0,
        announcement: this.announcer.text,
        choose: (key, value) => saveView(chooseView(this.chosenView, this.config, key, value)),
        reset: () => {
          saveView({});
          this.announcer.say(t('view_was_reset'));
        },
        close: () => this.closePanel(),
      }),
    )}
    ${this.panel(
      'filters',
      renderFilters({
        ...shared,
        query: this.query,
        filters: this.filters,
        counts: this.counts,
        bands: this.bands,
        parents: this.parents,
        areas: this.areas,
        parent: this.parent,
        area: this.area,
        problemOpen: this.openProblem !== null,
        chooseParent: choose('parent'),
        chooseArea: choose('area'),
        search: (query) => this.setQuery(query),
        toggle: (filter) => this.toggleFilter(filter),
      }),
    )}`;
  }

  /** What stays in view while something is selected, searched or filtered. */
  private bar(selected: MeshNode | undefined) {
    const { t } = this.i18n;
    return html`<div class="selection">
      <span>${selected ? t('path_of', { name: selected.name }) : this.resultText}</span>
      ${this.found.length > 1 ? this.nextButton() : nothing}
      <button type="button" data-focus="clear" @click=${() => this.clearFromBar()}>
        ${t('clear')}
      </button>
    </div>`;
  }

  private content(tree: MeshTree) {
    const { i18n } = this;
    const selected = this.state.mesh?.nodes.find(({ id }) => id === this.selected);
    return html`${this.filtered?.length === 0 ? this.message('info', i18n.t('no_filter_match')) : nothing}
      ${renderList(
        {
          i18n,
          thresholds: this.config.thresholds,
          standard: this.view.show_wifi_standard,
          addresses: this.view.sort_by === 'ip',
          grouped: this.view.group_by_connection,
          collapsed: this.collapsed,
          selected: selected?.id ?? null,
          matches: new Set(this.found),
          visible: this.visible,
          path: selected ? new Set([...this.pathIds(selected.id), selected.id]) : null,
          toggle: (id) => this.toggle(id),
          open: (id) => this.openDetails(id),
        },
        tree,
      )}
      ${this.active ? this.bar(selected) : nothing} ${this.panels()}
      <dialog
        class="details"
        aria-labelledby="details-title"
        @close=${() => this.closeDetails()}
        @pointerdown=${(event: Event) => this.onPress(event)}
        @click=${(event: Event) => {
          if (this.isBeside(event)) this.leaveDetails(() => {});
        }}
      >
        <div class="sr" role="status">${this.announcer.text}</div>
        ${this.details(tree)}
      </dialog>`;
  }

  protected override render() {
    if (!this.hass) return nothing;
    const { i18n, tree, state } = this;
    const { t, number } = i18n;
    const ready = tree !== null && (tree.root !== null || tree.loose.length > 0);
    const connected = this.nodes.filter(({ online }) => online === true).length;

    return html`<ha-card
      lang=${i18n.language}
      dir="ltr"
      @keydown=${(event: KeyboardEvent) => this.onKey(event)}
      @focusin=${(event: Event) => this.onFocus(event)}
    >
      <header>
        <div class="heading">
          <h2>${this.config.title ?? t('title')}</h2>
          ${
            ready && state.status === 'ready'
              ? html`<div class="time">
                  ${t('connected', { count: number(connected), total: number(this.nodes.length) })}
                </div>`
              : nothing
          }
        </div>
        ${ready ? this.tools() : nothing}
      </header>
      <div class="sr" role="status">${this.announcer.text}</div>
      ${ready && state.status !== 'ready' ? this.message('warn', this.outdatedText) : nothing}
      ${ready ? this.content(tree) : this.empty()}
    </ha-card>`;
  }

  static override styles = [
    treeStyles,
    listStyles,
    sheetStyles,
    detailsStyles,
    panelStyles,
    fieldStyles,
    problemStyles,
    cardStyles,
  ];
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
