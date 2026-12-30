import type { HomeAssistant } from '../ha/types';
import type { Mesh } from '../model/types';
import { FritzMeshSource } from './fritzmesh';

export interface SourceState {
  /**
   * - `ready`: the mesh is up to date
   * - `unavailable`: the source has no data right now, `mesh` is the last known one
   * - `missing`: there is no source
   * - `no_entity`, `no_mesh`: the chosen entity does not exist, or has no mesh
   */
  status: 'ready' | 'unavailable' | 'missing' | 'no_entity' | 'no_mesh';
  /** The same object as long as nothing changed. */
  mesh: Mesh | null;
  /** Without data since then, in milliseconds since the epoch. */
  since: number | null;
}

export interface MeshSource {
  /** Runs with every update of Home Assistant, so it has to be cheap. */
  read(hass: HomeAssistant, entity: string | undefined): SourceState;
}

/** A source that asks for its data itself calls `changed` when it arrives. */
export type SourceFactory = (changed: () => void) => MeshSource;

/** The first source for now. A choice between several belongs here. */
export const createSource: SourceFactory = () => new FritzMeshSource();
