/** Keeps the focus where it is while the content changes. Controls are named by `data-focus`. */
export class FocusKeeper {
  private focused: string | null = null;
  /** Where the focus goes if its control disappears with the next update, best first. */
  refuge: string[] = [];

  constructor(private readonly root: () => ShadowRoot | null) {}

  private get stops(): HTMLElement[] {
    return [...(this.root()?.querySelectorAll<HTMLElement>('[data-focus]') ?? [])];
  }

  /** Before an update. */
  remember(key = (this.root()?.activeElement as HTMLElement | null)?.dataset.focus): void {
    const keys = this.stops.map(({ dataset }) => dataset.focus as string);
    const at = key === undefined ? -1 : keys.indexOf(key);
    this.focused = keys[at] ?? null;
    // The neighbours, first the ones before.
    const near = at < 0 ? [] : [...keys.slice(0, at).reverse(), ...keys.slice(at + 1)];
    this.refuge = this.focused ? [...this.refuge, ...near] : [];
  }

  /** After an update. Reordering a list can drop the focus, and its control can disappear. */
  restore(): void {
    const { focused, refuge } = this;
    this.refuge = [];
    if (!focused || this.root()?.activeElement) return;
    const stops = new Map(this.stops.map((element) => [element.dataset.focus, element]));
    for (const key of [focused, ...refuge]) {
      const target = stops.get(key);
      target?.focus({ preventScroll: key === focused });
      // Controls behind an open dialog do not take the focus.
      if (target && this.root()?.activeElement === target) return;
    }
  }
}
