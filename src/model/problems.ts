import { pathTo } from './build-tree';
import { isInfrastructure, isSlow, signalLevel, slower, type Thresholds } from './quality';
import type { MeshNode, MeshTree } from './types';

/** The most urgent first. */
export const PROBLEM_KINDS = ['offline', 'slow', 'signal', 'wifi'] as const;
export type ProblemKind = (typeof PROBLEM_KINDS)[number];

/** A likely cause with one next step. The texts live in `i18n/`. */
export type Cause =
  | { rule: 'behind'; name: string }
  | { rule: 'power_or_cable' | 'power_or_range' | 'no_cable' }
  | { rule: 'cable' | 'distance' | 'slow_band'; rate: number }
  | { rule: 'signal'; signal: number; name: string }
  | { rule: 'signal_alone'; signal: number };

export interface Finding {
  node: MeshNode;
  cause: Cause;
}

export interface Problem {
  kind: ProblemKind;
  findings: Finding[];
}

export interface ProblemOptions {
  thresholds: Thresholds;
  /** Report repeaters that are connected by Wi-Fi. */
  wifiRepeaters: boolean;
}

/** Offline, or in the mesh without any connection to it. */
export const isLost = (node: MeshNode): boolean =>
  isInfrastructure(node) &&
  (node.online === false || (node.online === null && node.parent === null));

function find(
  node: MeshNode,
  above: MeshNode[],
  { thresholds, wifiRepeaters }: ProblemOptions,
): [ProblemKind, Cause] | null {
  const link = node.links[0];
  if (isLost(node)) {
    // The one closest to the box explains the ones behind it.
    const first = above.find(isLost);
    if (first) return ['offline', { rule: 'behind', name: first.name }];
    return ['offline', { rule: link?.medium === 'lan' ? 'power_or_cable' : 'power_or_range' }];
  }
  if (!link || node.online === false) return null;
  if (isSlow(node, thresholds)) {
    const rate = slower(link.rates) as number;
    if (link.medium === 'lan') return ['slow', { rule: 'cable', rate }];
    return ['slow', { rule: link.band === '2.4' ? 'slow_band' : 'distance', rate }];
  }
  if (link.signal !== null && signalLevel(link.signal, thresholds) === 'poor') {
    const { signal } = link;
    const name = above.at(-1)?.name;
    // Without a reported connection, nobody knows what the device is too far from.
    if (name === undefined) return ['signal', { rule: 'signal_alone', signal }];
    return ['signal', { rule: 'signal', signal, name }];
  }
  if (wifiRepeaters && node.kind === 'repeater' && link.medium === 'wifi') {
    return ['wifi', { rule: 'no_cable' }];
  }
  return null;
}

/** All problems, grouped by kind. Each device counts once, with its most urgent one. */
export function findProblems(
  tree: MeshTree,
  nodes: MeshNode[],
  options: ProblemOptions,
): Problem[] {
  const found = new Map<ProblemKind, Finding[]>(PROBLEM_KINDS.map((kind) => [kind, []]));
  for (const node of nodes) {
    const result = find(node, pathTo(tree, node.id), options);
    if (result) found.get(result[0])?.push({ node, cause: result[1] });
  }
  return [...found]
    .filter(([, findings]) => findings.length > 0)
    .map(([kind, findings]) => ({ kind, findings }));
}
