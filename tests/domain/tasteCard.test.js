import { describe, it, expect } from '@jest/globals';
import { GENRE_NAMES, asMovieGenres } from '../../src/domain/genres.js';
import { decadeLabel } from '../../src/domain/tasteDna.js';
import { GENRE_PHRASES, matchRequest, tasteCard, unseenMatches } from '../../src/domain/tasteCard.js';

// Cartão "Seu gosto" do perfil
const m = (id, genres, year, type = 'movie') => ({ id, type, genres, year, poster: `/${id}.jpg` });
const HISTORY = [m(1, [35], '1980'), m(2, [27, 53], '1984'), m(3, [27], '1987'), m(4, [18], '2015', 'tv'), m(5, [27], '1989')];

describe('tasteCard', () => {
  it('nothing watched, or nothing with a genre: no card', () => {
    expect(tasteCard([], { name: 'Ana' })).toBeNull();
    expect(tasteCard([m(1, [], '2001')], { name: 'Ana' })).toBeNull();
  });

  it('names the owner; a guest shares "Meu gosto"', () => {
    expect(tasteCard(HISTORY, { name: 'Ana' }).title).toBe('O gosto de Ana');
    expect(tasteCard(HISTORY, { name: null }).title).toBe('Meu gosto');
  });

  it('a clear favorite and a strong second', () => {
    const { line } = tasteCard([m(1, [18]), m(2, [18]), m(3, [878])], {});
    expect(line).toEqual({
      you: 'Você é de drama, com um pé na ficção científica',
      short: 'Drama, com um pé na ficção científica',
    });
  });

  it('two genres that weigh the same share the sentence', () => {
    const { line } = tasteCard([m(1, [18, 28])], {});
    expect(line).toEqual({ you: 'Você é meio ação, meio drama', short: 'Meio ação, meio drama' });
  });

  it('a weak second genre stays out', () => {
    const history = [1, 2, 3, 4, 5].map(id => m(id, [27]));
    expect(tasteCard([...history, m(6, [35])], {}).line.you).toBe('Você é de terror');
    expect(tasteCard(history, {}).line.you).toBe('Você é de terror');
  });

  it('every genre that can be a favorite has its words', () => {
    asMovieGenres(Object.keys(GENRE_NAMES).map(Number)).forEach(id => {
      expect(GENRE_PHRASES[id]).toHaveLength(2);
    });
  });

  it('a favorite decade needs more than one title', () => {
    expect(tasteCard(HISTORY, {}).decade).toBe('Década preferida: anos 80');
    expect(tasteCard([m(1, [18], '2003')], {}).decade).toBe('');
  });

  it('takes its color from the latest title of the favorite genre', () => {
    expect(tasteCard(HISTORY, {}).posterPath).toBe('/2.jpg');
    expect(tasteCard([{ ...m(1, [18]), poster: '' }], {}).posterPath).toBeNull();
  });
});

describe('decadeLabel', () => {
  it('short before 2000, full after', () => {
    expect(decadeLabel(1980)).toBe('Anos 80');
    expect(decadeLabel(2010)).toBe('Anos 2010');
  });
});

describe('matchRequest', () => {
  it('asks for well known movies of that genre', () => {
    expect(matchRequest(27)).toEqual({ path: '/discover/movie', params: { with_genres: '27', sort_by: 'vote_count.desc', include_adult: 'false', page: 1 } });
  });
});

describe('unseenMatches', () => {
  it('skips what was watched and what has no poster, up to three', () => {
    const results = [1, 6, 7, 8, 9].map(id => ({ id, poster_path: `/${id}.jpg` }));
    results.splice(2, 0, { id: 10, poster_path: null });
    expect(unseenMatches(results, HISTORY).map(r => r.id)).toEqual([6, 7, 8]);
  });

  it('a series with the same id does not hide a movie', () => {
    expect(unseenMatches([{ id: 4, poster_path: '/4.jpg' }], HISTORY).map(r => r.id)).toEqual([4]);
  });
});
