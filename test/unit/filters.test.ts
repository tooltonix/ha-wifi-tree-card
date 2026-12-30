import { describe, expect, it } from 'vitest';
import {
  applyFilters,
  countFilters,
  type Filter,
  searchTexts,
  withFilter,
} from '../../src/model/filters';
import { DEFAULT_THRESHOLDS } from '../../src/model/quality';
import { LAN, link, node, repeater } from '../fixtures/mesh';

const nodes = [
  node('cable', { links: [LAN] }),
  node('fast', { links: [link({ band: '6' })] }),
  node('weak', { links: [link({ band: '2.4', signal: -70 })] }),
  node('poor', { links: [link({ band: '2.4', signal: -90 })] }),
  node('gone', { online: false, links: [link({ signal: -90 })] }),
  node('lost', { online: null, links: [] }),
  repeater('both', { links: [link({ signal: null }), link({ band: '2.4', signal: null })] }),
];
const pass = (...filters: Filter[]): string[] =>
  applyFilters(nodes, new Set(filters), DEFAULT_THRESHOLDS).map(({ id }) => id);

describe('filters', () => {
  it('FIND-3 filters by connection, band, signal and state', () => {
    expect(pass()).toHaveLength(7);
    expect(pass('lan')).toEqual(['cable']);
    expect(pass('wifi')).toEqual(['fast', 'weak', 'poor', 'both']);
    expect(pass('band_6')).toEqual(['fast']);
    expect(pass('band_5')).toEqual(['both']);
    expect(pass('band_2')).toEqual(['weak', 'poor', 'both']);
    expect(pass('weak')).toEqual(['weak', 'poor']);
    expect(pass('offline')).toEqual(['gone', 'lost']);
    expect(pass('wifi', 'band_2', 'weak')).toEqual(['weak', 'poor']);
  });

  it('FIND-3 replaces filters that exclude each other', () => {
    const add = (filters: Filter[], filter: Filter): Filter[] => [
      ...withFilter(new Set(filters), filter),
    ];
    expect(add(['wifi', 'band_5'], 'band_2')).toEqual(['wifi', 'band_2']);
    expect(add(['wifi', 'band_5', 'weak'], 'lan')).toEqual(['lan']);
    expect(add(['wifi', 'weak'], 'band_5')).toEqual(['wifi', 'weak', 'band_5']);
    expect(add(['lan'], 'weak')).toEqual(['weak']);
    expect(add(['band_5', 'weak'], 'offline')).toEqual(['offline']);
  });

  it('FIND-3 counts what a tap leaves', () => {
    expect(countFilters(nodes, new Set(['band_2']), DEFAULT_THRESHOLDS)).toEqual({
      lan: 1,
      wifi: 3,
      band_2: 3,
      band_5: 1,
      band_6: 1,
      weak: 2,
      offline: 2,
    });
  });

  it('FIND-1 searches the MAC address with and without separators', () => {
    const texts = searchTexts(node('Phone', { mac: '02:00:00:00:00:AB', ip: '192.0.2.4' }));
    expect(texts).toEqual([
      'Phone',
      '192.0.2.4',
      '02:00:00:00:00:AB',
      '02-00-00-00-00-AB',
      '0200000000AB',
      null,
    ]);
    expect(searchTexts(node('Phone'))).toEqual(['Phone', null, null, null, null, null]);
  });
});
