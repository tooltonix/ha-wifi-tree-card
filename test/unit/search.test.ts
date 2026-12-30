import { describe, expect, it } from 'vitest';
import { choices, search } from '../../src/shared/search';

describe('search', () => {
  const items = ['Küche oben', 'Bad', 'Kellerküche'];
  const find = (query: string): string[] => search(items, (item) => [item, null, undefined], query);

  it('FIND-1 ignores case and accents and needs every word', () => {
    expect(find('KUCHE')).toEqual(['Küche oben', 'Kellerküche']);
    expect(find('oben küche')).toEqual(['Küche oben']);
    expect(find('  ')).toEqual([]);
    expect(find('x')).toEqual([]);
  });

  it('FIND-5 offers what occurs, with nothing last', () => {
    expect(
      choices(
        ['b2', 'a', '', 'b10', 'a'],
        (item) => item,
        (value) => value || 'none',
        (group) => group.length,
        'en',
      ),
    ).toEqual([
      { value: 'a', label: 'a', count: 2 },
      { value: 'b2', label: 'b2', count: 1 },
      { value: 'b10', label: 'b10', count: 1 },
      { value: '', label: 'none', count: 1 },
    ]);
  });
});
