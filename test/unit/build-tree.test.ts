import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  allEntries,
  buildTree,
  groupOf,
  pathTo,
  type TreeOptions,
  withPaths,
} from '../../src/model/build-tree';
import type { MeshNode, TreeNode } from '../../src/model/types';
import { parseMesh } from '../../src/sources/fritzmesh';
import { topology } from '../fixtures/home';
import { BOX, LAN, link, node, repeater } from '../fixtures/mesh';

/** The tree as indented text. */
const draw = (entries: TreeNode[]): string[] =>
  entries.flatMap(({ node: { name }, level, children }) => [
    `${'  '.repeat(level)}${name}`,
    ...draw(children),
  ]);
const build = (...nodes: MeshNode[]) => buildTree({ nodes }, { locale: 'en' });

describe('tree', () => {
  it('TREE-1 nests devices, switches and repeaters behind repeaters', () => {
    const mesh = parseMesh({ ...topology() });
    const { root, loose } = buildTree(mesh as NonNullable<typeof mesh>, { locale: 'en' });
    expect(draw(root ? [root] : [])).toMatchInlineSnapshot(`
      [
        "FRITZ!Box",
        "  Garden repeater",
        "    Pond pump",
        "  Library repeater",
        "    Attic repeater",
        "      Attic camera",
        "      Weather station",
        "    E-reader",
        "    Reading lamp",
        "    Speaker shelf",
        "  Studio repeater",
        "    Laptop red",
        "    Robot mower",
        "    Studio display",
        "  Workshop switch",
        "    Game console",
        "    Television",
        "  Door bell",
        "  Home server",
        "  Laptop grey",
        "  Network printer",
        "  Phone green",
        "  Tablet blue",
      ]
    `);
    expect(draw(loose)).toEqual(['Guest tablet', 'Old phone']);
  });

  it('TREE-2 sorts repeaters first, then switches, then devices, each by name', () => {
    const { root } = build(
      node('Device 10'),
      node('Device 2'),
      node('Switch', { kind: 'switch' }),
      BOX,
      repeater('Zebra'),
      repeater('Äpfel'),
    );
    expect(root?.children.map((child) => child.node.name)).toEqual([
      'Äpfel',
      'Zebra',
      'Switch',
      'Device 2',
      'Device 10',
    ]);
  });

  const namesWith = (options: TreeOptions, ...nodes: MeshNode[]) =>
    buildTree({ nodes: [BOX, ...nodes] }, options).root?.children.map((child) => child.node.name);
  const mixed = () => [
    node('a offline', { online: false }),
    node('b silent', { links: [] }),
    node('c wifi', { links: [link({ band: null })] }),
    node('d six', { links: [link({ band: '6' })] }),
    node('e five', { links: [link({ band: '5' })] }),
    node('f two', { links: [link({ band: '2.4' })] }),
    node('g cable', { links: [LAN] }),
    node('h switch', { kind: 'switch', links: [LAN] }),
    node('i repeater', { kind: 'repeater', online: false }),
  ];

  it('TREE-7 tells the kind of connection', () => {
    expect(mixed().slice(0, 7).map(groupOf)).toEqual([
      'offline',
      'not_reported',
      'wifi',
      '6',
      '5',
      '2.4',
      'lan',
    ]);
    expect(groupOf(node('gone', { online: false, links: [LAN] }))).toBe('offline');
    expect(groupOf(node('unknown', { online: null, links: [LAN] }))).toBe('lan');
    expect(groupOf(node('odd', { links: [link({ medium: null })] }))).toBe('not_reported');
  });

  it('TREE-7 groups devices by connection, not repeaters and switches', () => {
    expect(namesWith({ grouped: true }, ...mixed())).toEqual([
      'i repeater',
      'h switch',
      'g cable',
      'f two',
      'e five',
      'd six',
      'c wifi',
      'b silent',
      'a offline',
    ]);
  });

  it('TREE-7 keeps the order by name without options', () => {
    expect(namesWith({}, ...mixed())).toEqual([
      'i repeater',
      'h switch',
      'a offline',
      'b silent',
      'c wifi',
      'd six',
      'e five',
      'f two',
      'g cable',
    ]);
  });

  it('TREE-8 sorts by IP address as numbers, without address last by name', () => {
    const devices = [
      node('none b'),
      node('ten', { ip: '192.0.2.10' }),
      node('none a'),
      node('nine', { ip: '192.0.2.9' }),
      node('same b', { ip: '192.0.2.100' }),
      node('same a', { ip: '192.0.2.100' }),
      repeater('rep', { ip: '192.0.2.200' }),
    ];
    expect(namesWith({ sortBy: 'ip' }, ...devices)).toEqual([
      'rep',
      'nine',
      'ten',
      'same a',
      'same b',
      'none a',
      'none b',
    ]);
  });

  it('TREE-8 sorts by IP address within a group', () => {
    const devices = [
      node('wifi low', { ip: '192.0.2.1' }),
      node('cable high', { ip: '192.0.2.30', links: [LAN] }),
      node('cable low', { ip: '192.0.2.4', links: [LAN] }),
    ];
    expect(namesWith({ sortBy: 'ip', grouped: true }, ...devices)).toEqual([
      'cable low',
      'cable high',
      'wifi low',
    ]);
  });

  it('TREE-4 lists devices without a connection, repeaters with their devices', () => {
    const { loose } = build(
      BOX,
      node('lost', { parent: null }),
      node('stranger', { parent: 'nobody' }),
      repeater('alone', { parent: null }),
      node('child', { parent: 'alone' }),
    );
    expect(draw(loose)).toEqual(['alone', '  child', 'lost', 'stranger']);
  });

  it('TREE-5 cuts loops', () => {
    const { root, loose } = build(
      BOX,
      repeater('a', { parent: 'b' }),
      repeater('b', { parent: 'a' }),
      repeater('self', { parent: 'self' }),
      node('phone', { parent: 'b' }),
    );
    expect(root?.children).toEqual([]);
    expect(draw(loose)).toEqual(['a', '  b', '    phone', 'self']);
  });

  it('TREE-5 works without a box and without anything', () => {
    expect(draw(build(repeater('a'), node('c', { parent: 'a' })).loose)).toEqual(['a', '  c']);
    expect(build()).toEqual({ root: null, loose: [] });
  });

  it('FIND-2 finds the way to the box', () => {
    const tree = build(
      BOX,
      repeater('a'),
      repeater('b', { parent: 'a' }),
      node('c', { parent: 'b' }),
      node('lost', { parent: null }),
    );
    expect(pathTo(tree, 'c').map(({ id }) => id)).toEqual(['box', 'a', 'b']);
    expect(pathTo(tree, 'lost')).toEqual([]);
    expect(pathTo(tree, 'nobody')).toEqual([]);
    expect([...withPaths(tree, ['b', 'lost'])]).toEqual(['box', 'a', 'b', 'lost']);
  });

  it('TREE-5 places every node exactly once, whatever the parents are', () => {
    const id = fc.integer({ min: 0, max: 12 }).map(String);
    const nodes = fc.uniqueArray(
      fc.record({
        id,
        parent: fc.option(id),
        kind: fc.constantFrom(
          'box' as const,
          'repeater' as const,
          'switch' as const,
          'device' as const,
        ),
      }),
      { selector: (item) => item.id },
    );
    fc.assert(
      fc.property(nodes, fc.func(fc.integer()), (items, order) => {
        const all = items.map(({ id: name, ...rest }) => node(name, rest));
        const ids = allEntries(build(...all)).map((entry) => entry.node.id);
        expect([...ids].sort()).toEqual(all.map((item) => item.id).sort());
        // With one box, the order of the input does not matter.
        if (items.filter(({ kind }) => kind === 'box').length > 1) return;
        const mixed = [...all].sort((a, b) => order(a.id) - order(b.id));
        expect(allEntries(build(...mixed)).map((entry) => entry.node.id)).toEqual(ids);
      }),
    );
  });

  it('PERF-2 builds the tree of 200 devices in under 100 ms', () => {
    const nodes = [
      BOX,
      ...Array.from({ length: 10 }, (_, i) =>
        repeater(`r${i}`, { parent: i ? `r${i - 1}` : 'box' }),
      ),
      ...Array.from({ length: 200 }, (_, i) => node(`d${i}`, { parent: `r${i % 10}` })),
    ];
    const start = performance.now();
    expect(allEntries(build(...nodes))).toHaveLength(211);
    expect(performance.now() - start).toBeLessThan(100);
  });
});
