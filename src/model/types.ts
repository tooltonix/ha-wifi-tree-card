/** The box is the FRITZ!Box in the middle of the mesh. A second one works as a repeater. */
export type NodeKind = 'box' | 'repeater' | 'switch' | 'device';
export type Medium = 'lan' | 'wifi';
export type Band = '2.4' | '5' | '6';

/** Both directions in kbit/s. Which one is which is not known for every connection. */
export type Rates = readonly [number | null, number | null];

export interface Link {
  medium: Medium | null;
  band: Band | null;
  /** The best Wi-Fi standard both ends support, for example "Wi-Fi 6". */
  standard: string | null;
  /** Negotiated: what the connection can do. */
  rates: Rates;
  /** What it carried when the source looked. Almost nothing on an idle connection. */
  current: Rates;
  /** dBm. */
  signal: number | null;
  /** Uses the guest network. False as well if that is not known. */
  guest: boolean;
}

export interface MeshNode {
  /** MAC address in capitals. Without one, something else that is unique. */
  id: string;
  name: string;
  kind: NodeKind;
  /** ID of what it is connected to. Null: not reported. */
  parent: string | null;
  /** Null: not reported. */
  online: boolean | null;
  /** All connections to the parent, best first. */
  links: Link[];
  ip: string | null;
  mac: string | null;
  model: string | null;
  firmware: string | null;
  /** What everything connected to it carried together when the source looked. */
  traffic: Rates;
  /** An entity of the source for this device. */
  entity: string | null;
}

/** All nodes, in any order. Every ID occurs once. */
export interface Mesh {
  nodes: MeshNode[];
}

export interface TreeNode {
  node: MeshNode;
  /** 0 at the top. */
  level: number;
  children: TreeNode[];
}

export interface MeshTree {
  root: TreeNode | null;
  /** What has no known way to the box, with everything behind it. */
  loose: TreeNode[];
}
