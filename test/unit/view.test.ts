import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { chooseView, readView, saveView } from '../../src/view';

const config = { group_by_connection: false, show_wifi_standard: false, sort_by: 'name' } as const;

describe('VIEW-1 what the user chose', () => {
  let stored: Map<string, string>;
  beforeEach(() => {
    stored = new Map();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => stored.set(key, value),
      removeItem: (key: string) => stored.delete(key),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('comes back after it was saved', () => {
    expect(readView()).toEqual({});
    saveView({ group_by_connection: true, sort_by: 'ip' });
    expect(readView()).toEqual({ group_by_connection: true, sort_by: 'ip' });
  });

  it('SAFE-3 leaves nothing behind once it is reset', () => {
    saveView({ show_wifi_standard: true });
    saveView({});
    expect(stored.size).toBe(0);
  });

  it('keeps only what differs from the configuration', () => {
    const grouped = chooseView({}, config, 'group_by_connection', true);
    expect(grouped).toEqual({ group_by_connection: true });
    expect(chooseView(grouped, config, 'sort_by', 'ip')).toEqual({
      group_by_connection: true,
      sort_by: 'ip',
    });
    expect(chooseView(grouped, config, 'group_by_connection', false)).toEqual({});
  });

  it.each(['', 'no json', 'null', '[]', '5', '{"sort_by":"mac","group_by_connection":"yes"}'])(
    'ignores damaged data: %s',
    (value) => {
      stored.set('wifi-tree-card-view', value);
      expect(readView()).toEqual({});
    },
  );

  it('works without storage', () => {
    const forbid = () => {
      throw new Error('forbidden');
    };
    vi.stubGlobal('localStorage', { getItem: forbid, setItem: forbid, removeItem: forbid });
    expect(readView()).toEqual({});
    expect(() => saveView({ sort_by: 'ip' })).not.toThrow();
  });
});
