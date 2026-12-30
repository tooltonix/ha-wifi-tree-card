import { css, html, nothing, type TemplateResult } from 'lit';
import { repeat } from 'lit/directives/repeat.js';
import { describeLink, formatRate, formatSignal, type Texts } from './i18n';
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

/** Below this level the indent stops, so that names stay readable on a phone. A number replaces it. */
const DEEP = 4;

const linkIcon = ({ links }: MeshNode): string =>
  links[0]?.medium === 'lan' ? 'mdi:ethernet' : 'mdi:wifi';

export function nodeIcon(node: MeshNode): string {
  const { kind, online, links } = node;
  if (kind === 'box') return 'mdi:router-wireless';
  if (kind === 'repeater') return 'mdi:access-point';
  if (kind === 'switch') return 'mdi:switch';
  if (online === null || !links[0]) return 'mdi:help-network-outline';
  if (online) return linkIcon(node);
  return links[0].medium === 'lan' ? 'mdi:lan-disconnect' : 'mdi:wifi-off';
}

export const countConnected = ({ children }: TreeNode): number =>
  children.filter(({ node }) => node.online === true).length;

/** Connection, data rate and number of devices. */
function facts({ i18n }: ListContext, entry: TreeNode) {
  const { t, plural } = i18n;
  const { node, children } = entry;
  const link = node.links[0];
  const mesh = node.kind === 'box' || isInfrastructure(node);
  const count =
    mesh && children.length > 0
      ? html`<span>${plural('devices', countConnected(entry))}</span>`
      : nothing;
  if (node.kind === 'box') return html`<span aria-hidden="true">${t('box')}</span>${count}`;
  if (node.online === false) return html`<span class="state">${t('offline')}</span>`;
  return html`<span class="connection">
      ${mesh && link ? html`<ha-icon .icon=${linkIcon(node)} aria-hidden="true"></ha-icon>` : nothing}
      <span class="sr">${t('connection')} </span>${describeLink(i18n, link)}
    </span>
    ${
      link
        ? html`<span class="rate">
            <span class="sr">${t('data_rate')} </span>${formatRate(i18n, slower(link.rates))}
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
    <span class="icon"><ha-icon .icon=${nodeIcon(node)} aria-hidden="true"></ha-icon>${
      level === null ? nothing : html`<span class="level" aria-hidden="true">${level}</span>`
    }</span>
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
            ${branches(ctx, children)}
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
`;
