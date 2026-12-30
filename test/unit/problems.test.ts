import { describe, expect, it } from 'vitest';
import { allEntries, buildTree } from '../../src/model/build-tree';
import { findProblems, type ProblemOptions } from '../../src/model/problems';
import { DEFAULT_THRESHOLDS } from '../../src/model/quality';
import type { MeshNode } from '../../src/model/types';
import { BOX, LAN, link, node, repeater } from '../fixtures/mesh';

/** Kind, device and cause of every problem. */
function problems(nodes: MeshNode[], options: Partial<ProblemOptions> = {}): unknown[] {
  const tree = buildTree({ nodes: [BOX, ...nodes] });
  return findProblems(
    tree,
    allEntries(tree).map((entry) => entry.node),
    { thresholds: DEFAULT_THRESHOLDS, wifiRepeaters: false, ...options },
  ).flatMap(({ kind, findings }) => findings.map(({ node: { id }, cause }) => [kind, id, cause]));
}
const cable = (rate: number) => [{ ...LAN, rates: [rate, rate] as const }];
const radio = (rate: number, band: '2.4' | '5' = '5') => [
  link({ band, rates: [rate, rate], signal: null }),
];

describe('problems', () => {
  it('INS-1 INS-2 explains an offline repeater', () => {
    expect(problems([repeater('r', { online: false, links: [LAN] })])).toEqual([
      ['offline', 'r', { rule: 'power_or_cable' }],
    ]);
    expect(problems([repeater('r', { online: false })])).toEqual([
      ['offline', 'r', { rule: 'power_or_range' }],
    ]);
    expect(problems([repeater('r', { online: null, parent: null, links: [] })])).toEqual([
      ['offline', 'r', { rule: 'power_or_range' }],
    ]);
  });

  it('INS-3 names the first offline repeater as the cause for those behind it', () => {
    expect(
      problems([
        repeater('a', { online: false }),
        repeater('b', { online: false, parent: 'a' }),
        repeater('c', { online: false, parent: 'b' }),
      ]).slice(1),
    ).toEqual([
      ['offline', 'b', { rule: 'behind', name: 'a' }],
      ['offline', 'c', { rule: 'behind', name: 'a' }],
    ]);
  });

  it('INS-2 explains a slow connection of a repeater', () => {
    expect(
      problems([
        repeater('a', { links: cable(100_000) }),
        repeater('b', { links: radio(120_000) }),
        repeater('c', { links: radio(120_000, '2.4') }),
      ]),
    ).toEqual([
      ['slow', 'a', { rule: 'cable', rate: 100_000 }],
      ['slow', 'b', { rule: 'distance', rate: 120_000 }],
      ['slow', 'c', { rule: 'slow_band', rate: 120_000 }],
    ]);
  });

  it('INS-2 explains a poor signal', () => {
    const poor = link({ signal: -80 });
    expect(problems([repeater('r'), node('d', { parent: 'r', links: [poor] })])).toEqual([
      ['signal', 'd', { rule: 'signal', signal: -80, name: 'r' }],
    ]);
    // Nothing is known to be too far from.
    expect(problems([node('d', { parent: null, online: null, links: [poor] })])).toEqual([
      ['signal', 'd', { rule: 'signal_alone', signal: -80 }],
    ]);
  });

  it('INS-5 reports repeaters on Wi-Fi unless this is turned off', () => {
    const nodes = [repeater('r'), repeater('l', { links: [LAN] }), node('d')];
    expect(problems(nodes, { wifiRepeaters: true })).toEqual([['wifi', 'r', { rule: 'no_cable' }]]);
    expect(problems(nodes)).toEqual([]);
  });

  it('counts a slow repeater on Wi-Fi once', () => {
    const slow = repeater('r', { links: radio(50_000) });
    expect(problems([slow], { wifiRepeaters: true })).toHaveLength(1);
  });

  it('INS-4 reports nothing that is normal', () => {
    expect(
      problems([
        repeater('2.4 GHz', { links: radio(300_000, '2.4') }),
        repeater('unknown rate', { links: [link({ rates: [null, null], signal: null })] }),
        repeater('unknown state', { online: null }),
        repeater('no link', { links: [] }),
        node('left the house', { online: false, links: [link({ signal: -90 })] }),
        node('weak', { links: [link({ signal: -74, band: '2.4' })] }),
        node('unknown', { online: null, parent: null, links: [] }),
      ]),
    ).toEqual([]);
  });

  it('lists the most urgent first', () => {
    const kinds = problems(
      [
        repeater('a'),
        node('b', { links: [link({ signal: -90 })] }),
        repeater('c', { links: radio(10_000) }),
        repeater('d', { online: false }),
      ],
      { wifiRepeaters: true },
    ).map((entry) => (entry as string[])[0]);
    expect(kinds).toEqual(['offline', 'slow', 'signal', 'wifi']);
  });
});
