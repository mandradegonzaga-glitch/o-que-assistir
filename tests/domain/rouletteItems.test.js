import { describe, it, expect } from '@jest/globals';
import { isSameRouletteItem, normalizeRouletteItems } from '../../src/domain/rouletteItems.js';

// Itens da Roleta: antes só o nome; agora também id, tipo e pôster (para o pôster e o "Ver título")
describe('normalizeRouletteItems', () => {
  it('old saved names still work', () => {
    expect(normalizeRouletteItems(['Duna', 'Parasita'])).toEqual([{ name: 'Duna' }, { name: 'Parasita' }]);
  });

  it('keeps the title data and drops what is not an item', () => {
    expect(normalizeRouletteItems([{ name: 'Duna', id: 438631, type: 'movie', poster: '/d.jpg' }, '', null, { id: 1 }, 7]))
      .toEqual([{ name: 'Duna', id: 438631, type: 'movie', poster: '/d.jpg' }]);
    expect(normalizeRouletteItems(undefined)).toEqual([]);
  });
});

describe('isSameRouletteItem', () => {
  it('same title by id and type; typed names by name', () => {
    expect(isSameRouletteItem({ name: 'A', id: 1, type: 'movie' }, { name: 'Outro nome', id: 1, type: 'movie' })).toBe(true);
    expect(isSameRouletteItem({ name: 'A', id: 1, type: 'movie' }, { name: 'A', id: 1, type: 'tv' })).toBe(false);
    expect(isSameRouletteItem({ name: 'Duna' }, { name: 'Duna', id: 2, type: 'movie' })).toBe(true);
  });
});
