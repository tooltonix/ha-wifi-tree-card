import type { MeshNode, Rates } from './types';

export type Level = 'good' | 'weak' | 'poor' | 'unknown';

export interface Thresholds {
  /** dBm. */
  good: number;
  /** dBm. */
  weak: number;
  /** Mbit/s. */
  slow_uplink: number;
}

export const DEFAULT_THRESHOLDS: Thresholds = { good: -65, weak: -75, slow_uplink: 150 };

const STRONG = -55;

export function signalLevel(signal: number | null, { good, weak }: Thresholds): Level {
  if (signal === null) return 'unknown';
  if (signal >= good) return 'good';
  return signal >= weak ? 'weak' : 'poor';
}

/** Number of filled signal bars, 0 to 4. */
export function signalBars(signal: number | null, thresholds: Thresholds): number {
  const level = signalLevel(signal, thresholds);
  if (signal === null || level === 'unknown') return 0;
  if (level === 'poor') return 1;
  if (level === 'weak') return 2;
  return signal >= Math.max(STRONG, thresholds.good) ? 4 : 3;
}

/** The slower direction in kbit/s. */
export function slower([a, b]: Rates): number | null {
  if (a === null || b === null) return a ?? b;
  return Math.min(a, b);
}

export const isInfrastructure = ({ kind }: MeshNode): boolean =>
  kind === 'repeater' || kind === 'switch';

/** A repeater or switch whose connection is slow. */
export function isSlow(node: MeshNode, { slow_uplink }: Thresholds): boolean {
  const rate = node.links[0] ? slower(node.links[0].rates) : null;
  return (
    isInfrastructure(node) && node.online !== false && rate !== null && rate < slow_uplink * 1000
  );
}

/** How good the connection of a node is, for the colour of its line. */
export function linkLevel(node: MeshNode, thresholds: Thresholds): Level {
  const link = node.links[0];
  if (!link || node.online === false) return 'unknown';
  if (isInfrastructure(node)) {
    if (slower(link.rates) === null) return 'unknown';
    return isSlow(node, thresholds) ? 'weak' : 'good';
  }
  return link.medium === 'lan' ? 'good' : signalLevel(link.signal, thresholds);
}
