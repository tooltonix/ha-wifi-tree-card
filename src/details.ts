import { css, html, type TemplateResult } from 'lit';
import type { DeviceInfo } from './ha/registry';
import { describeLink, formatRates, formatSignal, type Texts } from './i18n';
import { nodeIcon } from './list';
import { signalLevel, type Thresholds } from './model/quality';
import type { MeshNode } from './model/types';
import { renderSheet, type SheetAction } from './shared/sheet';

export interface DetailsContext {
  i18n: Texts;
  thresholds: Thresholds;
  node: MeshNode;
  info: DeviceInfo | undefined;
  /** What lies between it and the box, from the box down. */
  above: MeshNode[];
  /** How many devices are connected to it. Null: it has no branch. */
  connected: number | null;
  /** Likely causes of its problems, as finished sentences. */
  causes: string[];
  collapsed: boolean;
  close(): void;
  toggle(): void;
  /** Null without an entity. */
  moreInfo: (() => void) | null;
  /** Null without access to the device page. */
  devicePage: (() => void) | null;
}

function signalText({ i18n, thresholds }: DetailsContext, signal: number | null): string {
  if (signal === null) return '–';
  return `${formatSignal(i18n, signal)} (${i18n.t(`level_${signalLevel(signal, thresholds)}`)})`;
}

/** The stops from the device to the box, one below the other. Its own name is already the title. */
const renderWay = (above: MeshNode[]): TemplateResult =>
  html`<ol class="way">
    ${[...above].reverse().map(
      (stop) => html`<li>
        <ha-icon .icon=${nodeIcon(stop)} aria-hidden="true"></ha-icon><span>${stop.name}</span>
      </li>`,
    )}
  </ol>`;

/** Leads to the web page of the device. Only for a plain address, because the source is not trusted. */
function renderAddress(
  { i18n }: DetailsContext,
  ip: string | null,
): string | TemplateResult | null {
  if (!ip || !/^\d{1,3}(\.\d{1,3}){3}$/.test(ip)) return ip;
  return html`<a
    class="address"
    href="http://${ip}/"
    target="_blank"
    rel="noopener noreferrer"
    aria-label=${i18n.t('open_address', { name: ip })}
    >${ip}<ha-icon icon="mdi:open-in-new" aria-hidden="true"></ha-icon
  ></a>`;
}

export const detailsStyles = css`
  .address {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 24px;
    margin: -2px 0;
    color: inherit;
    --mdc-icon-size: 16px;
  }
  .way {
    margin: 0;
    padding: 0;
    list-style: none;
    --mdc-icon-size: 20px;
  }
  .way li {
    position: relative;
    display: flex;
    gap: 12px;
    padding: 4px 0;
  }
  .way ha-icon {
    flex: none;
    color: var(--secondary-text-color, #5f6368);
  }
  .way span {
    min-width: 0;
  }
  /* The line from one stop to the next, as in the tree. */
  .way li:not(:last-child)::after {
    content: '';
    position: absolute;
    top: 26px;
    bottom: -2px;
    left: 9px;
    border-left: 2px solid var(--divider-color, #c7c7c7);
  }
`;

export function renderDetails(ctx: DetailsContext): TemplateResult {
  const { i18n, node, info, above } = ctx;
  const { t, plural } = i18n;
  const box = node.kind === 'box';
  // The connection of something offline is only the last known one.
  const [link, ...others] = node.online === false ? [] : node.links;
  const loose = above.length === 0 && !box;
  // Behind a repeater without a connection, the way ends before the box.
  const reachesBox = above[0]?.kind === 'box';
  const facts: [string, string | TemplateResult | null, boolean?][] = [
    [t('status'), node.online === false ? t('offline') : loose ? t('loose') : null],
    [t('way'), reachesBox ? renderWay(above) : null, true],
    [t('connection'), link ? describeLink(i18n, link) : null],
    [t('data_rate'), link ? formatRates(i18n, link.rates) : null],
    [
      t('current_rate'),
      link?.current.some((rate) => rate !== null) ? formatRates(i18n, link.current) : null,
    ],
    [
      t('signal'),
      node.kind === 'device' && link?.medium === 'wifi' ? signalText(ctx, link.signal) : null,
    ],
    [t('network'), link?.guest ? t('guest_network') : null],
    [t('standard'), link?.standard ? t('up_to', { name: link.standard }) : null],
    [
      t('more_connections'),
      others.length === 0
        ? null
        : i18n.list(
            others.map(
              (other) => `${describeLink(i18n, other)}, ${formatRates(i18n, other.rates)}`,
            ),
          ),
    ],
    [t('connected_devices'), ctx.connected === null ? null : plural('devices', ctx.connected)],
    [
      t('devices_rate'),
      node.online !== false && node.traffic.some((rate) => rate !== null)
        ? formatRates(i18n, node.traffic)
        : null,
    ],
    [t('ip'), box || node.online ? renderAddress(ctx, node.ip) : node.ip],
    [t('mac'), node.mac],
    [t('area'), info?.area ?? null],
    [t('model'), node.model ?? info?.model ?? null],
    [t('firmware'), node.firmware],
  ];
  const actions: SheetAction[] = [];
  if (ctx.moreInfo) {
    actions.push({ icon: 'mdi:information-outline', label: t('more_info'), run: ctx.moreInfo });
  }
  if (ctx.devicePage) {
    actions.push({ icon: 'mdi:cog', label: t('device_page'), run: ctx.devicePage });
  }
  if (ctx.connected !== null) {
    actions.push({
      icon: ctx.collapsed ? 'mdi:chevron-right' : 'mdi:chevron-down',
      label: t(ctx.collapsed ? 'expand_branch' : 'collapse_branch'),
      run: ctx.toggle,
    });
  }
  return renderSheet({
    title: node.name,
    subtitle: t(node.kind),
    closeLabel: t('close'),
    close: ctx.close,
    warnings: ctx.causes,
    facts,
    actions,
  });
}
