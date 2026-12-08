import { describe, it, expect } from '@jest/globals';
import {
  MEDIA_KIND, MEDIA_TYPES, SHOWCASES, getTitle, getYear, getTmdbEndpoint, isSeriesType, showcaseOf, showcaseParams, fromLibraryItem, storedRating, toLibraryItem, withRating
} from '../../src/domain/mediaItem.js';

// Nota do TMDB guardada com o título salvo (repasse da etapa 3): só quando existe e faz sentido
describe('nota guardada', () => {
  it('vem do TMDB (vote_average) ou do que já estava guardado (rating), com uma casa', () => {
    expect(storedRating({ vote_average: 8.456 })).toBe(8.5);
    expect(storedRating({ rating: 7 })).toBe(7);
    expect(storedRating({ vote_average: '6.1' })).toBe(6.1); // numeric do banco pode vir como texto
  });

  it('sem nota, zero ou fora de 0 a 10: nenhuma', () => {
    expect(storedRating({})).toBeNull();
    expect(storedRating({ vote_average: 0 })).toBeNull();
    expect(storedRating({ vote_average: 11 })).toBeNull();
    expect(storedRating({ vote_average: 'x' })).toBeNull();
    expect(storedRating(null)).toBeNull();
  });

  it('o título guardado só ganha o campo quando há nota (os antigos ficam como eram)', () => {
    expect(withRating({ id: 1 }, { vote_average: 8 })).toEqual({ id: 1, rating: 8 });
    expect(withRating({ id: 1 }, {})).toEqual({ id: 1 });
    expect(toLibraryItem({ id: 5, title: 'A', poster_path: '/a.jpg', vote_average: 7.25, media_type: 'movie' }))
      .toEqual({ id: 5, poster: '/a.jpg', title: 'A', type: 'movie', rating: 7.3 });
  });

  // Para a contagem "Em 12 dias" da Biblioteca (captação de 2026-12-08)
  it('guarda a data de estreia (filme ou série) quando o TMDB a tem', () => {
    expect(toLibraryItem({ id: 5, title: 'A', poster_path: '/a.jpg', release_date: '2026-12-20' }, 'movie').release).toBe('2026-12-20');
    expect(toLibraryItem({ id: 6, name: 'B', poster_path: '/b.jpg', first_air_date: '2027-01-02' }, 'tv').release).toBe('2027-01-02');
    expect(toLibraryItem({ id: 7, title: 'C', poster_path: '/c.jpg', release_date: '' }, 'movie')).not.toHaveProperty('release');
  });

  it('o salvo volta ao formato do TMDB (para o sorteio da lista); sem tipo guardado, filme', () => {
    expect(fromLibraryItem({ id: 5, poster: '/a.jpg', title: 'A', type: 'tv', rating: 7.3 }))
      .toEqual({ id: 5, poster_path: '/a.jpg', title: 'A', media_type: 'tv', vote_average: 7.3 });
    expect(fromLibraryItem({ id: 6, poster: '/b.jpg', title: 'B' }).media_type).toBe('movie');
  });
});

describe('getTitle', () => {
  it('returns title when present', () => {
    expect(getTitle({ title: 'Inception' })).toBe('Inception');
  });
  it('falls back to name when title absent', () => {
    expect(getTitle({ name: 'Breaking Bad' })).toBe('Breaking Bad');
  });
  it('returns empty string when both absent', () => {
    expect(getTitle({})).toBe('');
  });
  it('prefers title over name', () => {
    expect(getTitle({ title: 'A', name: 'B' })).toBe('A');
  });
});

describe('getYear', () => {
  it('extracts year from release_date', () => {
    expect(getYear({ release_date: '2010-07-16' })).toBe('2010');
  });
  it('falls back to first_air_date', () => {
    expect(getYear({ first_air_date: '2008-01-20' })).toBe('2008');
  });
  it('returns empty string when both absent', () => {
    expect(getYear({})).toBe('');
  });
  it('prefers release_date over first_air_date', () => {
    expect(getYear({ release_date: '2020-01-01', first_air_date: '2010-01-01' })).toBe('2020');
  });
});

describe('getTmdbEndpoint', () => {
  it('maps dorama to tv', () => {
    expect(getTmdbEndpoint('dorama')).toBe('tv');
  });
  it('passes movie through', () => {
    expect(getTmdbEndpoint('movie')).toBe('movie');
  });
  it('passes tv through', () => {
    expect(getTmdbEndpoint('tv')).toBe('tv');
  });
});

// Novos tipos (2026-12-05): Anime e Novela são vitrines do app, como o Dorama; no TMDB são séries
describe('vitrines: dorama, anime e novela', () => {
  it('têm nome e vão ao TMDB como série', () => {
    expect(MEDIA_TYPES).toEqual(['movie', 'tv', 'dorama', 'anime', 'novela']);
    expect(MEDIA_KIND.anime.many).toBe('Animes');
    expect(MEDIA_KIND.novela.a).toBe('Uma novela');
    expect(getTmdbEndpoint('anime')).toBe('tv');
    expect(getTmdbEndpoint('novela')).toBe('tv');
    expect(['movie', 'tv', 'dorama', 'anime', 'novela'].map(isSeriesType)).toEqual([false, true, true, true, true]);
  });

  it('cada uma diz de onde vem e que gênero precisa ter (ou não ter)', () => {
    expect(SHOWCASES.dorama).toMatchObject({ origin: 'KR', without: '16' });
    expect(SHOWCASES.anime).toMatchObject({ origin: 'JP', genre: '16' });
    expect(SHOWCASES.novela).toMatchObject({ origin: 'BR', genre: '10766' }); // só brasileiras (pedido do usuário)
    expect(showcaseParams('anime')).toEqual({ with_origin_country: 'JP', with_genres: '16' });
    expect(showcaseParams('dorama')).toEqual({ with_origin_country: 'KR', without_genres: '16' });
  });

  it('reconhece a vitrine de uma série pelo país e pelos gêneros (da busca ou dos detalhes)', () => {
    expect(showcaseOf({ origin_country: ['KR'], genre_ids: [18] })).toBe('dorama');
    expect(showcaseOf({ origin_country: ['KR'] })).toBe('dorama'); // sem gêneros: como antes
    expect(showcaseOf({ origin_country: ['KR'], genre_ids: [16] })).toBeNull(); // animação coreana não é dorama
    expect(showcaseOf({ origin_country: ['JP'], genres: [{ id: 16 }, { id: 10759 }] })).toBe('anime');
    expect(showcaseOf({ origin_country: ['JP'], genre_ids: [18] })).toBeNull(); // série japonesa com atores
    expect(showcaseOf({ origin_country: ['BR'], genre_ids: [10766, 18] })).toBe('novela');
    expect(showcaseOf({ origin_country: ['MX'], genres: [{ id: 10766 }] })).toBeNull(); // mexicana: série
    expect(showcaseOf({ origin_country: ['GB'], genre_ids: [10766] })).toBeNull(); // soap britânica
    expect(showcaseOf({ origin_country: ['US'], genre_ids: [18] })).toBeNull();
    expect(showcaseOf(null)).toBeNull();
  });
});

// O banco guarda o tipo do app em media_type, com uma regra (CHECK) por tabela: um tipo novo sem a
// migração daria erro ao salvar na conta. A última migração de tipos tem de aceitar todos.
describe('banco e tipos do app', () => {
  it('as regras de media_type aceitam todos os tipos (episódios: as séries)', async () => {
    const { readFileSync } = await import('node:fs');
    const sql = readFileSync(new URL('../../database/media_types_anime_novela.sql', import.meta.url), 'utf8');
    const checks = [...sql.matchAll(/alter table public\.(\w+) add constraint \w+\s+check \(media_type in \(([^)]*)\)\)/g)]
      .map(([, table, list]) => [table, list.match(/'(\w+)'/g).map(v => v.slice(1, -1)).sort()]);
    expect(checks).toHaveLength(7);
    for (const [table, types] of checks) {
      const expected = table === 'episode_progress' ? MEDIA_TYPES.filter(isSeriesType) : MEDIA_TYPES;
      expect({ table, types }).toEqual({ table, types: [...expected].sort() });
    }
  });
});
