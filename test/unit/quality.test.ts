import { describe, expect, it } from 'vitest';
import {
  DEFAULT_THRESHOLDS as limits,
  linkLevel,
  signalBars,
  signalLevel,
  slower,
} from '../../src/model/quality';
import { LAN, link, node, repeater } from '../fixtures/mesh';

describe('signal strength', () => {
  it.each([
    [-40, 'good', 4],
    [-55, 'good', 4],
    [-56, 'good', 3],
    [-65, 'good', 3],
    [-66, 'weak', 2],
    [-75, 'weak', 2],
    [-76, 'poor', 1],
    [null, 'unknown', 0],
  ] as const)('ROW-1 %s dBm is %s with %s bars', (signal, level, bars) => {
    expect(signalLevel(signal, limits)).toBe(level);
    expect(signalBars(signal, limits)).toBe(bars);
  });

  it('ROW-7 takes the slower direction', () => {
    expect(slower([300, 100])).toBe(100);
    expect(slower([null, 100])).toBe(100);
    expect(slower([300, null])).toBe(300);
    expect(slower([null, null])).toBeNull();
  });

  it('ROW-6 rates the connection for the colour of the line', () => {
    const wifi = (rate: number | null) => link({ signal: null, rates: [rate, rate] });
    expect(linkLevel(node('a', { links: [LAN] }), limits)).toBe('good');
    expect(linkLevel(node('a', { links: [link({ signal: -80 })] }), limits)).toBe('poor');
    expect(linkLevel(node('a', { online: false }), limits)).toBe('unknown');
    expect(linkLevel(node('a', { links: [] }), limits)).toBe('unknown');
    expect(linkLevel(repeater('r', { links: [wifi(866_000)] }), limits)).toBe('good');
    expect(linkLevel(repeater('r', { links: [wifi(149_000)] }), limits)).toBe('weak');
    expect(linkLevel(repeater('r', { links: [wifi(null)] }), limits)).toBe('unknown');
  });
});
