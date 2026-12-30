/** What the user chose for the look of the list. Everything else comes from the configuration. */
import type { CardConfig } from './config';
import { SORT_KEYS } from './model/build-tree';
import { isMapping } from './shared/config';

export type View = Pick<CardConfig, 'group_by_connection' | 'show_wifi_standard' | 'sort_by'>;

/** One entry for all cards in this browser. It contains nothing about devices. */
const KEY = 'wifi-tree-card-view';

/** Whatever is damaged or from another version counts as not chosen. */
export function readView(): Partial<View> {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    if (!isMapping(raw)) return {};
    const view: Partial<View> = {};
    for (const key of ['group_by_connection', 'show_wifi_standard'] as const) {
      const value = raw[key];
      if (typeof value === 'boolean') view[key] = value;
    }
    const sort = SORT_KEYS.find((key) => key === raw.sort_by);
    if (sort) view.sort_by = sort;
    return view;
  } catch {
    // The browser can forbid it.
    return {};
  }
}

export function saveView(view: Partial<View>): void {
  try {
    if (Object.keys(view).length === 0) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, JSON.stringify(view));
  } catch {
    // The choice then lasts while the card is on screen.
  }
}

/** The choice with one more. What the configuration says anyway is no choice. */
export function chooseView<Key extends keyof View>(
  view: Partial<View>,
  config: View,
  key: Key,
  value: View[Key],
): Partial<View> {
  const { [key]: _, ...rest } = view;
  return (value === config[key] ? rest : { ...rest, [key]: value }) as Partial<View>;
}
