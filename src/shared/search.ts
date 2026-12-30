/** Search by words, and choices for a dropdown. */

/** Case and accents do not matter: "kuche" finds "Küche". */
const simplify = (text: string): string =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Items whose texts contain every word of the query, in the given order. */
export function search<Item>(
  items: Item[],
  textsOf: (item: Item) => (string | null | undefined)[],
  query: string,
): Item[] {
  const words = simplify(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  return items.filter((item) => {
    const text = simplify(textsOf(item).filter(Boolean).join(' '));
    return words.every((word) => text.includes(word));
  });
}

export interface Choice {
  value: string;
  label: string;
  count: number;
}

/** The values that occur, sorted by label. No value comes last. */
export function choices<Item>(
  items: Item[],
  keyOf: (item: Item) => string,
  labelFor: (value: string) => string,
  /** How many of the items with a value the other filters leave. */
  countOf: (items: Item[]) => number,
  locale: string,
): Choice[] {
  const groups = new Map<string, Item[]>();
  for (const item of items) {
    const value = keyOf(item);
    const group = groups.get(value);
    if (group) group.push(item);
    else groups.set(value, [item]);
  }
  const collator = new Intl.Collator(locale, { numeric: true, sensitivity: 'base' });
  return [...groups]
    .map(([value, group]) => ({ value, label: labelFor(value), count: countOf(group) }))
    .sort(
      (a, b) =>
        Number(a.value === '') - Number(b.value === '') || collator.compare(a.label, b.label),
    );
}
