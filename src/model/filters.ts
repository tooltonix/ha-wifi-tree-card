import { signalLevel, type Thresholds } from './quality';
import type { Band, MeshNode } from './types';

export type Filter = 'lan' | 'wifi' | 'band_2' | 'band_5' | 'band_6' | 'weak' | 'offline';

export const BAND_FILTERS: Record<Band, Filter> = { '2.4': 'band_2', '5': 'band_5', '6': 'band_6' };
export const FILTERS: Filter[] = ['lan', 'wifi', 'band_2', 'band_5', 'band_6', 'weak', 'offline'];

/** Nothing passes two filters of one group. */
const EXCLUSIVE: Filter[][] = [
  ['lan', 'wifi', 'offline'],
  ['lan', 'band_2', 'band_5', 'band_6', 'offline'],
  ['lan', 'weak', 'offline'],
];

/** The filters with one more. It replaces those that it excludes. */
export function withFilter(filters: ReadonlySet<Filter>, filter: Filter): Set<Filter> {
  const excluded = EXCLUSIVE.filter((group) => group.includes(filter)).flat();
  return new Set([...filters].filter((other) => !excluded.includes(other))).add(filter);
}

/** The connection of something offline is a memory, so it only passes "not connected". */
function passes(node: MeshNode, filter: Filter, thresholds: Thresholds): boolean {
  if (filter === 'offline') return node.online !== true;
  if (node.online !== true) return false;
  if (filter === 'weak') {
    const signal = node.links[0]?.signal ?? null;
    return ['weak', 'poor'].includes(signalLevel(signal, thresholds));
  }
  return node.links.some(
    ({ medium, band }) => medium === filter || (band !== null && BAND_FILTERS[band] === filter),
  );
}

export const applyFilters = (
  nodes: MeshNode[],
  filters: ReadonlySet<Filter>,
  thresholds: Thresholds,
): MeshNode[] =>
  nodes.filter((node) => [...filters].every((filter) => passes(node, filter, thresholds)));

/** The number on each filter: how many devices a tap leaves. */
export const countFilters = (
  nodes: MeshNode[],
  active: ReadonlySet<Filter>,
  thresholds: Thresholds,
): Record<Filter, number> =>
  Object.fromEntries(
    FILTERS.map((filter) => [
      filter,
      applyFilters(nodes, withFilter(active, filter), thresholds).length,
    ]),
  ) as Record<Filter, number>;

/** What the search looks at. A MAC address is found with colons, with hyphens and without. */
export const searchTexts = ({ name, ip, mac, model }: MeshNode): (string | null)[] => [
  name,
  ip,
  mac,
  mac?.replaceAll(':', '-') ?? null,
  mac?.replaceAll(':', '') ?? null,
  model,
];
