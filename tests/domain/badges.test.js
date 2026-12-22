import { describe, it, expect } from '@jest/globals';
import {
  computeBadgeStatuses, BADGE_DEFINITIONS, isNightOwlWatch, badgeProgress, nearestBadges } from '../../src/domain/badges.js';

// Ganhou a conquista? Pelo mesmo cálculo que o perfil usa
const isBadgeEarned = (name, ...args) => computeBadgeStatuses(...args).find(s => s.badge.name === name).unlocked;

const makeHistory = (n) => Array.from({ length: n }, (_, i) => ({ id: i, genres: [], type: 'movie' }));

describe('isBadgeEarned', () => {
  it('Iniciante: true when history has 1 item', () => {
    expect(isBadgeEarned('Iniciante', makeHistory(1), 0)).toBe(true);
  });

  it('Iniciante: false when history is empty', () => {
    expect(isBadgeEarned('Iniciante', [], 0)).toBe(false);
  });

  it('Cinéfilo: true when history has 10 items', () => {
    expect(isBadgeEarned('Cinéfilo', makeHistory(10), 0)).toBe(true);
  });

  it('Cinéfilo: false when history has 9 items', () => {
    expect(isBadgeEarned('Cinéfilo', makeHistory(9), 0)).toBe(false);
  });

  it('Maratonista: true with 5 series, false with 4', () => {
    const series = n => Array.from({ length: n }, (_, i) => ({ id: i, type: 'tv' }));
    expect(isBadgeEarned('Maratonista', series(5), 0)).toBe(true);
    expect(isBadgeEarned('Maratonista', series(4), 0)).toBe(false);
  });

  it('Maratonista: doramas count as series', () => {
    const items = Array.from({ length: 5 }, (_, i) => ({ id: i, type: i % 2 ? 'tv' : 'dorama' }));
    expect(isBadgeEarned('Maratonista', items, 0)).toBe(true);
  });

  it('Crítico: true when history has 50 items', () => {
    expect(isBadgeEarned('Crítico', makeHistory(50), 0)).toBe(true);
  });

  it('Apostador: true when wins >= 5', () => {
    expect(isBadgeEarned('Apostador', [], 5)).toBe(true);
  });

  it('Apostador: false when wins < 5', () => {
    expect(isBadgeEarned('Apostador', [], 4)).toBe(false);
  });

  it('Old School: true for a title released before 2000', () => {
    expect(isBadgeEarned('Old School', [{ id: 1, year: '1999' }], 0)).toBe(true);
    expect(isBadgeEarned('Old School', [{ id: 1, year: '2000' }], 0)).toBe(false);
  });

  it('Rei do Terror: true when 3+ items have genre 27', () => {
    const history = [
      { id: 1, genres: [27], type: 'movie' },
      { id: 2, genres: [27], type: 'movie' },
      { id: 3, genres: [27], type: 'movie' }
    ];
    expect(isBadgeEarned('Rei do Terror', history, 0)).toBe(true);
  });

  it('Rei do Terror: false when fewer than 3 horror films', () => {
    const history = [
      { id: 1, genres: [27], type: 'movie' },
      { id: 2, genres: [28], type: 'movie' }
    ];
    expect(isBadgeEarned('Rei do Terror', history, 0)).toBe(false);
  });

  it('genre badges need 3 titles of the genre', () => {
    const of = (genre, n) => Array.from({ length: n }, (_, i) => ({ id: i, genres: [genre] }));
    [['Comediante', 35], ['Romântico', 10749], ['Sci-Fi Nerd', 878], ['Adrenalina', 28]].forEach(([name, genre]) => {
      expect(isBadgeEarned(name, of(genre, 3), 0)).toBe(true);
      expect(isBadgeEarned(name, of(genre, 2), 0)).toBe(false);
    });
  });

  it('Madrugador: true when something was watched at 3h local time', () => {
    const history = [{ id: 1, genres: [], type: 'movie', watchedAt: new Date(2026, 9, 28, 3, 0).toISOString() }];
    expect(isBadgeEarned('Madrugador', history, 0)).toBe(true);
  });

  it('Madrugador: false when everything was watched during the day', () => {
    const history = [{ id: 1, genres: [], type: 'movie', watchedAt: new Date(2026, 9, 28, 14, 0).toISOString() }];
    expect(isBadgeEarned('Madrugador', history, 0)).toBe(false);
  });
});

describe('computeBadgeStatuses', () => {
  it('returns array with same length as BADGE_DEFINITIONS', () => {
    const result = computeBadgeStatuses([], 0);
    expect(result.length).toBe(BADGE_DEFINITIONS.length);
  });

  it('all unlocked:false for empty history and 0 wins', () => {
    const result = computeBadgeStatuses([], 0);
    expect(result.every(r => r.unlocked === false)).toBe(true);
  });

  it('Iniciante is unlocked when history has 1 item', () => {
    const result = computeBadgeStatuses(makeHistory(1), 0);
    const iniciante = result.find(r => r.badge.name === 'Iniciante');
    expect(iniciante.unlocked).toBe(true);
  });
});

describe('streak badges', () => {
  it('uses the best streak, not the current one', () => {
    expect(isBadgeEarned('Foguinho', [], 0, { bestStreak: 7 })).toBe(true);
    expect(isBadgeEarned('Foguinho', [], 0, { bestStreak: 6 })).toBe(false);
    expect(isBadgeEarned('Imparável', [], 0, { bestStreak: 100 })).toBe(true);
  });

  it('does not break without progress', () => {
    expect(isBadgeEarned('Constante', [], 0)).toBe(false);
  });
});

describe('social badges', () => {
  const withSocial = social => ({ bestStreak: 0, social });

  it('count friends, shares, tickets and matches at their thresholds', () => {
    const cases = [
      ['Turma', 'friends', 1], ['Popular', 'friends', 5],
      ['Indicador', 'sharesSent', 1], ['Curador', 'sharesSent', 10],
      ['Bilheteiro', 'ticketsShared', 1], ['Par Perfeito', 'matches', 1],
    ];
    cases.forEach(([name, key, needed]) => {
      expect(isBadgeEarned(name, [], 0, withSocial({ [key]: needed }))).toBe(true);
      expect(isBadgeEarned(name, [], 0, withSocial({ [key]: needed - 1 }))).toBe(false);
    });
  });

  it('do not break with progress saved before the social counters', () => {
    expect(isBadgeEarned('Turma', [], 0, { bestStreak: 3 })).toBe(false);
    expect(isBadgeEarned('Par Perfeito', [], 0)).toBe(false);
  });

  it('all live in the Social category and have an icon', async () => {
    const { BADGE_ICONS } = await import('../../src/ui/badgeIcons.js');
    const socials = BADGE_DEFINITIONS.filter(b => b.category === 'Social');
    expect(socials.map(b => b.name)).toEqual(['Turma', 'Popular', 'Indicador', 'Curador', 'Bilheteiro', 'Par Perfeito']);
    BADGE_DEFINITIONS.forEach(b => expect(BADGE_ICONS[b.icon]).toContain('<svg'));
  });
});

describe('badgeProgress', () => {
  const byName = name => BADGE_DEFINITIONS.find(b => b.name === name);

  it('counts how far a locked badge is', () => {
    expect(badgeProgress(byName('Cinéfilo'), makeHistory(4), 0)).toEqual({ current: 4, goal: 10, counted: true });
  });

  it('never goes past the goal', () => {
    expect(badgeProgress(byName('Cinéfilo'), makeHistory(25), 0).current).toBe(10);
  });

  it('reads wins, best streak and social counters', () => {
    expect(badgeProgress(byName('Apostador'), [], 3).current).toBe(3);
    expect(badgeProgress(byName('Constante'), [], 0, { bestStreak: 12 }).current).toBe(12);
    expect(badgeProgress(byName('Curador'), [], 0, { social: { sharesSent: 6 } }).current).toBe(6);
    expect(badgeProgress(byName('Rei do Terror'), [{ id: 1, genres: [27] }], 0).current).toBe(1);
  });

  it('done-or-not badges (goal 1) are not counted', () => {
    ['Iniciante', 'Old School', 'Madrugador', 'Turma', 'Indicador', 'Bilheteiro', 'Par Perfeito'].forEach(name => {
      expect(badgeProgress(byName(name), [], 0).counted).toBe(false);
    });
    expect(badgeProgress(byName('Old School'), [{ id: 1, year: '1990' }, { id: 2, year: '1985' }], 0).current).toBe(1);
  });

  it('survives missing data', () => {
    expect(badgeProgress(byName('Apostador'), undefined, undefined)).toEqual({ current: 0, goal: 5, counted: true });
    expect(badgeProgress(byName('Popular'), [], 0, null).current).toBe(0);
  });

  it('every badge has a positive whole goal', () => {
    BADGE_DEFINITIONS.forEach(b => expect(Number.isInteger(b.goal) && b.goal > 0).toBe(true));
  });

  it('computeBadgeStatuses carries current and goal, and unlocked matches check', () => {
    const history = makeHistory(12);
    computeBadgeStatuses(history, 2, { bestStreak: 8 }).forEach(s => {
      expect(s.unlocked).toBe(s.badge.check(history, 2, { bestStreak: 8 }));
      expect(s.current).toBeLessThanOrEqual(s.goal);
    });
    const cinefilo = computeBadgeStatuses(makeHistory(4), 0).find(s => s.badge.name === 'Cinéfilo');
    expect(cinefilo).toMatchObject({ unlocked: false, current: 4, goal: 10, counted: true });
  });
});

describe('isNightOwlWatch', () => {
  it('true from 0h to 4h59', () => {
    expect(isNightOwlWatch({ watchedAt: new Date(2026, 0, 1, 0, 0).toISOString() })).toBe(true);
    expect(isNightOwlWatch({ watchedAt: new Date(2026, 0, 1, 4, 59).toISOString() })).toBe(true);
  });

  it('false from 5h onwards', () => {
    expect(isNightOwlWatch({ watchedAt: new Date(2026, 0, 1, 5, 0).toISOString() })).toBe(false);
    expect(isNightOwlWatch({ watchedAt: new Date(2026, 0, 1, 23, 59).toISOString() })).toBe(false);
  });

  it('false when watchedAt is missing or invalid', () => {
    expect(isNightOwlWatch({})).toBe(false);
    expect(isNightOwlWatch(null)).toBe(false);
    expect(isNightOwlWatch({ watchedAt: 'not-a-date' })).toBe(false);
  });
});

describe('nearestBadges', () => {
  const status = (name, current, goal) => ({ badge: { name }, unlocked: current >= goal, current, goal });

  it('puts the closest to unlock first and leaves out the unlocked ones', () => {
    const list = [status('meio', 5, 10), status('pronta', 3, 3), status('quase', 9, 10), status('longe', 1, 100)];
    expect(nearestBadges(list, 2).map(s => s.badge.name)).toEqual(['quase', 'meio']);
  });

  it('with nothing done yet, suggests the smallest goals', () => {
    expect(nearestBadges([status('cem', 0, 100), status('uma', 0, 1)]).map(s => s.badge.name)).toEqual(['uma', 'cem']);
  });
});
