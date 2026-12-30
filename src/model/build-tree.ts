import type { Mesh, MeshNode, MeshTree, NodeKind, TreeNode } from './types';

const RANK: Record<NodeKind, number> = { box: 0, repeater: 1, switch: 2, device: 3 };

/** Code unit order: the same on every device, unlike a locale-aware comparison. */
const byId = (a: MeshNode, b: MeshNode): number => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

export function buildTree({ nodes }: Mesh, locale?: string): MeshTree {
  const collator = new Intl.Collator(locale, { numeric: true, sensitivity: 'base' });
  const sorted = [...nodes].sort(
    (a, b) => RANK[a.kind] - RANK[b.kind] || collator.compare(a.name, b.name) || byId(a, b),
  );
  const known = new Set(nodes.map(({ id }) => id));
  const top = nodes.find(({ kind }) => kind === 'box');
  const childrenOf = new Map<string, MeshNode[]>();
  for (const node of sorted) {
    if (node === top || node.parent === null) continue;
    const siblings = childrenOf.get(node.parent);
    if (siblings) siblings.push(node);
    else childrenOf.set(node.parent, [node]);
  }

  // Everything is placed once, so a loop ends where it began.
  const placed = new Set<MeshNode>();
  const place = (node: MeshNode, level: number): TreeNode => {
    placed.add(node);
    const children: TreeNode[] = [];
    for (const child of childrenOf.get(node.id) ?? []) {
      if (!placed.has(child)) children.push(place(child, level + 1));
    }
    return { node, level, children };
  };

  const root = top ? place(top, 0) : null;
  const loose: TreeNode[] = [];
  const hasParent = ({ parent }: MeshNode): boolean => parent !== null && known.has(parent);
  // First those without a parent, then what is left: loops.
  for (const first of [true, false]) {
    for (const node of sorted) {
      if (!placed.has(node) && !(first && hasParent(node))) loose.push(place(node, 0));
    }
  }
  loose.sort((a, b) => sorted.indexOf(a.node) - sorted.indexOf(b.node));
  return { root, loose };
}

const flatten = (entry: TreeNode): TreeNode[] => [entry, ...entry.children.flatMap(flatten)];

/** Everything in the order of the list, with the box. */
export const allEntries = ({ root, loose }: MeshTree): TreeNode[] =>
  [...(root ? [root] : []), ...loose].flatMap(flatten);

/** The nodes above a node, from the top down, without the node itself. */
export function pathTo({ root, loose }: MeshTree, id: string): MeshNode[] {
  const find = (entry: TreeNode): MeshNode[] | null => {
    if (entry.node.id === id) return [];
    for (const child of entry.children) {
      const path = find(child);
      if (path) return [entry.node, ...path];
    }
    return null;
  };
  for (const entry of [...(root ? [root] : []), ...loose]) {
    const path = find(entry);
    if (path) return path;
  }
  return [];
}

/** The given nodes together with everything above them. */
export const withPaths = (tree: MeshTree, ids: Iterable<string>): Set<string> =>
  new Set([...ids].flatMap((id) => [...pathTo(tree, id).map((node) => node.id), id]));
