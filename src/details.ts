import type { TemplateResult } from 'lit';
import type { DeviceInfo } from './ha/registry';
import { describeLink, formatRates, formatSignal, type Texts } from './i18n';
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

export function renderDetails(ctx: DetailsContext): TemplateResult {
  const { i18n, node, info, above } = ctx;
  const { t, plural } = i18n;
  const box = node.kind === 'box';
  // The connection of something offline is only the last known one.
  const [link, ...others] = node.online === false ? [] : node.links;
  const loose = above.length === 0 && !box;
  const facts: [string, string | null][] = [
    [t('status'), node.online === false ? t('offline') : loose ? t('loose') : null],
    [
      t('way'),
      loose || box ? null : [node, ...[...above].reverse()].map(({ name }) => name).join(' → '),
    ],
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
    [t('ip'), node.ip],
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
