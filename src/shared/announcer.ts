/** What a screen reader hears after an action. Live values never end up here. */
export class Announcer {
  text = '';
  private silence: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly changed: () => void) {}

  say(text: string): void {
    clearTimeout(this.silence);
    // The same text twice is no change, so nobody would hear it. A space at the end makes it one.
    this.text = text === this.text ? `${text}\u00a0` : text;
    // Later it would only be in the way of somebody who reads line by line.
    this.silence = setTimeout(() => {
      this.text = '';
      this.changed();
    }, 5000);
    this.changed();
  }

  stop(): void {
    clearTimeout(this.silence);
    this.text = '';
  }
}
