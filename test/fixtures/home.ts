/** An invented home in the format of the topology sensor of FRITZ! Mesh 1.3.8. */
import type { HassEntity } from '../../src/ha/types';
import home from './home.json' with { type: 'json' };

export const SENSOR = 'sensor.fritz_box_mesh_192_0_2_1_topology';

type Raw = Record<string, unknown>;
export interface Topology {
  host: string;
  mesh_nodes: (Raw & { name: string; clients: Raw[] })[];
  unassigned_clients: Raw[];
}

/** A copy, so that a test can change it. */
export const topology = (): Topology => structuredClone(home) as unknown as Topology;

export const sensor = (attributes: object = topology()): HassEntity => ({
  state: '6',
  attributes: { ...attributes, friendly_name: 'Topology' },
});

export const unavailable = (since?: string): HassEntity => ({
  state: 'unavailable',
  attributes: { friendly_name: 'Topology' },
  ...(since ? { last_changed: since } : {}),
});
