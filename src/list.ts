import { css, html, nothing, type TemplateResult } from 'lit';
import { repeat } from 'lit/directives/repeat.js';
import { describeLink, formatRate, formatSignal, type Texts } from './i18n';
import { type Group, groupOf } from './model/build-tree';
import { isLost } from './model/problems';
import {
  isInfrastructure,
  linkLevel,
  signalBars,
  signalLevel,
  slower,
  type Thresholds,
} from './model/quality';
import type { MeshNode, MeshTree, TreeNode } from './model/types';

export interface ListContext {
  i18n: Texts;
  thresholds: Thresholds;
  /** Show the Wi-Fi standard of each device. */
  standard: boolean;
  /** Show the IP address, because the list is sorted by it. */
  addresses: boolean;
  /** Put a line above the devices with the same kind of connection. */
  grouped: boolean;
  collapsed: ReadonlySet<string>;
  selected: string | null;
  /** The selected device and its way to the box. Null: nothing is selected. */
  path: ReadonlySet<string> | null;
  /** Devices found by the search. */
  matches: ReadonlySet<string>;
  /** Devices that pass the filters, with their paths. Null: no filter is set. */
  visible: ReadonlySet<string> | null;
  toggle(id: string): void;
  /** Selects a device and opens its details. */
  open(id: string): void;
}

/** Below this level the indent stops, so that names stay readable on a phone. Screen readers hear the level. */
const DEEP = 4;

const linkIcon = ({ links }: MeshNode): string =>
  links[0]?.medium === 'lan' ? 'mdi:ethernet' : 'mdi:wifi';

export function nodeIcon(node: MeshNode): string {
  const { kind, online, links } = node;
  if (kind === 'box') return 'mdi:router-wireless';
  // Only what belongs to the mesh is a repeater here. Any other one arrives as a device.
  if (kind === 'repeater') return 'mdi:access-point-network';
  if (kind === 'switch') return 'mdi:switch';
  if (online === null || !links[0]) return 'mdi:help-network-outline';
  if (online) return linkIcon(node);
  return links[0].medium === 'lan' ? 'mdi:lan-disconnect' : 'mdi:wifi-off';
}

export const countConnected = ({ children }: TreeNode): number =>
  children.filter(({ node }) => node.online === true).length;

/** Connection, data rate and number of devices. */
function facts({ i18n, standard, addresses, grouped }: ListContext, entry: TreeNode) {
  const { t, plural } = i18n;
  const { node, children } = entry;
  const link = node.links[0];
  const mesh = node.kind === 'box' || isInfrastructure(node);
  const count =
    mesh && children.length > 0
      ? html`<span>${plural('devices', countConnected(entry))}</span>`
      : nothing;
  const address =
    addresses && node.ip
      ? html`<span class="ip"><span class="sr">${t('ip')} </span>${node.ip}</span>`
      : nothing;
  if (node.kind === 'box') {
    return html`<span aria-hidden="true">${t('box')}</span>${address}${count}`;
  }
  if (node.online === false) return html`<span class="state">${t('offline')}</span>${address}`;
  // The name of its group says it already.
  const known = grouped && node.kind === 'device' && entry.level > 0;
  return html`<span class=${known ? 'sr' : 'connection'}>
      ${mesh && link ? html`<ha-icon .icon=${linkIcon(node)} aria-hidden="true"></ha-icon>` : nothing}
      <span class="sr">${t('connection')} </span>${describeLink(i18n, link)}
    </span>
    ${
      standard && link?.standard
        ? html`<span class="standard">${t('up_to', { name: link.standard })}</span>`
        : nothing
    }
    ${
      link
        ? html`<span class="rate">
            <span class="sr">${t('data_rate')} </span>${formatRate(i18n, slower(link.rates))}
          </span>`
        : nothing
    }
    ${address}
    ${
      link?.guest
        ? html`<span class="guest">
            <ha-icon icon="mdi:bag-suitcase" aria-hidden="true"></ha-icon>${t('guest')}
          </span>`
        : nothing
    }
    ${count}`;
}

function strength({ i18n, thresholds }: ListContext, node: MeshNode) {
  const link = node.links[0];
  if (node.kind !== 'device' || link?.medium !== 'wifi' || node.online === false) return nothing;
  const level = signalLevel(link.signal, thresholds);
  const bars = signalBars(link.signal, thresholds);
  return html`<span class="link ${level}">
    <span class="sr">${i18n.t('signal')} </span>
    <span class="signal">${formatSignal(i18n, link.signal)}</span>
    <span class="bars" aria-hidden="true">
      ${[1, 2, 3, 4].map((bar) => html`<i class=${bar <= bars ? 'on' : ''}></i>`)}
    </span>
    <span class="sr">, ${i18n.t(`level_${level}`)}</span>
  </span>`;
}

function row(ctx: ListContext, entry: TreeNode, children: boolean): TemplateResult {
  const { t } = ctx.i18n;
  const { node } = entry;
  const level = entry.level > DEEP ? entry.level : null;
  const warning = isLost(node) ? t(node.online === false ? 'offline' : 'loose') : null;
  const open = !ctx.collapsed.has(node.id);
  const match = ctx.matches.has(node.id);
  const place = ctx.path === null ? '' : ctx.path.has(node.id) ? 'path' : match ? '' : 'faded';

  const content = html`
    <span class="icon"><ha-icon .icon=${nodeIcon(node)} aria-hidden="true"></ha-icon></span>
    <span class="text">
      <span class="name">
        ${
          warning
            ? html`<ha-icon class="warning" icon="mdi:alert" aria-hidden="true"></ha-icon
                ><span class="sr">${warning}. </span>`
            : nothing
        }${match ? html`<span class="sr">${t('is_match')}. </span>` : nothing}<span class="label" title=${node.name}>${node.name}</span>
      </span>
      <span class="meta">
        <span class="sr">${t(node.kind)}. ${
          level === null ? nothing : `${t('level', { level: String(level) })}. `
        }</span>
        ${facts(ctx, entry)}
      </span>
    </span>
    ${strength(ctx, node)}
  `;

  return html`<div class="row ${node.online === false ? 'dim' : ''} ${children ? 'parent' : ''} ${place} ${match ? 'match' : ''} ${ctx.selected === node.id ? 'selected' : ''}">
    ${
      children
        ? html`<button
            type="button"
            class="chevron"
            data-focus="t:${node.id}"
            aria-expanded=${open ? 'true' : 'false'}
            aria-label=${t(open ? 'collapse' : 'expand', { name: node.name })}
            @click=${() => ctx.toggle(node.id)}
          >
            <ha-icon
              .icon=${open ? 'mdi:chevron-down' : 'mdi:chevron-right'}
              aria-hidden="true"
            ></ha-icon>
          </button>`
        : html`<span class="chevron"></span>`
    }
    <button
      type="button"
      class="main"
      data-focus="m:${node.id}"
      aria-haspopup="dialog"
      aria-current=${ctx.selected === node.id ? 'true' : nothing}
      @click=${() => ctx.open(node.id)}
    >
      ${content}
    </button>
  </div>`;
}

const isVisible = (ctx: ListContext, { node }: TreeNode): boolean =>
  ctx.visible?.has(node.id) ?? true;

function branch(ctx: ListContext, entry: TreeNode): TemplateResult {
  const { node } = entry;
  const children = entry.children.filter((child) => isVisible(ctx, child));
  return html`<li class=${linkLevel(node, ctx.thresholds)}>
    ${row(ctx, entry, children.length > 0)}
    ${
      children.length > 0 && !ctx.collapsed.has(node.id)
        ? html`<ul role="list" class=${entry.level >= DEEP ? 'deep' : ''}>
            ${ctx.grouped ? groups(ctx, children) : branches(ctx, children)}
          </ul>`
        : nothing
    }
  </li>`;
}

const branches = (ctx: ListContext, entries: TreeNode[]) =>
  repeat(
    entries,
    ({ node }) => node.id,
    (entry) => branch(ctx, entry),
  );

function groupName({ t, number }: Texts, group: Group): string {
  if (group === 'lan' || group === 'wifi' || group === 'not_reported' || group === 'offline') {
    return t(group);
  }
  return t('wifi_band', { band: number(Number(group)) });
}

/** The tree is sorted by group already, so the order here is also the one of the search. */
function groups(ctx: ListContext, entries: TreeNode[]) {
  const devices = new Map<Group, TreeNode[]>();
  for (const entry of entries) {
    if (entry.node.kind !== 'device') continue;
    const group = groupOf(entry.node);
    devices.set(group, [...(devices.get(group) ?? []), entry]);
  }
  return html`${branches(
    ctx,
    entries.filter(({ node }) => node.kind !== 'device'),
  )}${repeat(
    devices,
    ([group]) => group,
    ([group, members]) => html`<li class="group">
      <div class="group-name">${groupName(ctx.i18n, group)}</div>
      <ul role="list">${branches(ctx, members)}</ul>
    </li>`,
  )}`;
}

/** Safari does not treat a list without markers as a list, unless its role is explicit. */
export function renderList(ctx: ListContext, { root, loose }: MeshTree): TemplateResult {
  const { t } = ctx.i18n;
  const others = loose.filter((entry) => isVisible(ctx, entry));
  return html`
    ${
      root && isVisible(ctx, root)
        ? html`<ul role="list" class="tree">${branch(ctx, root)}</ul>`
        : nothing
    }
    ${
      others.length > 0
        ? html`<section>
            <h3>${t('loose')}</h3>
            <p>${t('loose_text')}</p>
            <ul role="list" class="flat">${branches(ctx, others)}</ul>
          </section>`
        : nothing
    }
  `;
}

export const listStyles = css`
  .signal {
    white-space: nowrap;
  }
  .group-name {
    position: relative;
    padding: 8px 8px 2px;
    font-size: 12px;
    font-weight: 500;
    line-height: 1.34;
    color: var(--secondary-text-color, #5f6368);
  }
  /* The devices of a group stay where they would be without it. */
  ul ul > .group > ul {
    margin-left: calc(-1 * var(--indent));
  }
  /* The line of the tree next to the whole group. As ::before it lies below the coloured lines. */
  ul ul > .group::before {
    bottom: 0;
    width: 0;
    height: auto;
    border-color: var(--divider-color, #c7c7c7);
    border-width: 0 0 0 2px;
    border-radius: 0;
  }
  ul ul > .group:last-child::before,
  ul ul > .group::after {
    display: none;
  }
  /* The line of the tree next to the name of the last group. */
  .group:last-child > .group-name::before {
    content: '';
    position: absolute;
    left: -6px;
    top: 0;
    bottom: 0;
    border-left: 2px solid var(--divider-color, #c7c7c7);
  }
  ul ul.deep > .group > ul {
    --indent: 0px;
  }
  .deep .group-name::before,
  .deep .group > ul > li::before,
  .deep .group > ul > li::after {
    display: none;
  }
`;
