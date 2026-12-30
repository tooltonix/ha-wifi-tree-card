/** Short ways to write a small mesh in a test. */
import type { Link, MeshNode } from '../../src/model/types';

export const link = (changes: Partial<Link> = {}): Link => ({
  medium: 'wifi',
  band: '5',
  standard: null,
  rates: [866_000, 866_000],
  current: [null, null],
  signal: -50,
  guest: false,
  ...changes,
});

export const LAN = link({ medium: 'lan', band: null, signal: null, rates: [1e6, 1e6] });

export const node = (id: string, changes: Partial<MeshNode> = {}): MeshNode => ({
  id,
  name: id,
  kind: 'device',
  parent: 'box',
  online: true,
  links: [link()],
  ip: null,
  mac: null,
  model: null,
  firmware: null,
  traffic: [null, null],
  entity: null,
  ...changes,
});

export const BOX = node('box', { kind: 'box', parent: null, links: [] });
export const repeater = (id: string, changes: Partial<MeshNode> = {}): MeshNode =>
  node(id, { kind: 'repeater', links: [link({ signal: null })], ...changes });
