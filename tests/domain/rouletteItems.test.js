import { describe, it, expect } from '@jest/globals';
import { ROULETTE_FILL_LIMIT, fillRoulette, isSameRouletteItem, normalizeRouletteItems } from '../../src/domain/rouletteItems.js';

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

describe('fillRoulette', () => {
  const t = (id, type = 'movie') => ({ name: `T${id}`, id, type });

  it('adds titles that are not on the wheel yet, in order, until the wheel has the limit', () => {
    const current = [t(1), { name: 'Digitado' }];
    const candidates = [t(1), t(2), t(2), t(3, 'tv'), t(4), t(5)];
    expect(fillRoulette(current, candidates, 5)).toEqual([t(2), t(3, 'tv'), t(4)]);
  });

  it('adds nothing when the wheel is already full or nothing is new', () => {
    expect(fillRoulette([t(1), t(2)], [t(3)], 2)).toEqual([]);
    expect(fillRoulette([t(1)], [t(1)], 8)).toEqual([]);
  });

  it('fills up to eight options by default', () => {
    const many = Array.from({ length: 20 }, (_, i) => t(i + 1));
    expect(fillRoulette([], many)).toHaveLength(ROULETTE_FILL_LIMIT);
    expect(ROULETTE_FILL_LIMIT).toBe(8);
  });
});
