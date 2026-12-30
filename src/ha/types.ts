/** The few Home Assistant types the card needs. */

export interface HassEntity {
  state: string;
  attributes: Record<string, unknown>;
  /** ISO time of the last change of the state. */
  last_changed?: string;
}

export interface HassDevice {
  id: string;
  name?: string | null;
  name_by_user?: string | null;
  identifiers: [string, string][];
  connections?: [string, string][];
  manufacturer?: string | null;
  model?: string | null;
  area_id?: string | null;
}

/** An entry of the entity registry, as the frontend keeps it for every user. */
export interface HassRegistryEntity {
  entity_id: string;
  device_id?: string | null;
  platform?: string;
  entity_category?: string | null;
  hidden?: boolean;
}

export interface HomeAssistant {
  states: Record<string, HassEntity | undefined>;
  devices?: Record<string, HassDevice>;
  entities?: Record<string, HassRegistryEntity>;
  areas?: Record<string, { name: string } | undefined>;
  user?: { is_admin: boolean };
  language?: string;
  locale?: { language: string; time_format?: string };
}
