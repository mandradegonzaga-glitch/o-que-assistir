import { describe, it, expect } from '@jest/globals';
import { MAX_SUGGESTIONS, titleSuggestions } from '../../src/domain/titleSuggestions.js';

// Sugestões ao digitar (busca do Início e Roleta, pedido do usuário em 2026-11-12)
describe('titleSuggestions', () => {
  const movie = (id, extra = {}) => ({ id, title: `Filme ${id}`, release_date: '2014-11-06', poster_path: `/${id}.jpg`, media_type: 'movie', ...extra });

  it('keeps name, year, poster and type', () => {
    expect(titleSuggestions([movie(1)], 'movie')).toEqual([{ id: 1, name: 'Filme 1', year: '2014', poster: '/1.jpg', type: 'movie' }]);
    expect(titleSuggestions([{ id: 2, name: 'Série', first_air_date: '2016-07-15', poster_path: '/2.jpg', media_type: 'tv' }], 'movie'))
      .toEqual([{ id: 2, name: 'Série', year: '2016', poster: '/2.jpg', type: 'tv' }]);
  });

  it('drops people and titles without poster, and shows at most five', () => {
    const results = [{ id: 9, name: 'Pessoa', media_type: 'person', profile_path: '/p.jpg' }, movie(3, { poster_path: null }), ...[4, 5, 6, 7, 8, 10].map(id => movie(id))];
    expect(titleSuggestions(results, 'movie').map(s => s.id)).toEqual([4, 5, 6, 7, 8]);
    expect(MAX_SUGGESTIONS).toBe(5);
  });

  // O TMDB acha palavras inteiras e põe os obscuros na frente ("dun": A Iniciação antes de Duna)
  it('the best known come first (most votes), keeping the TMDB order on ties', () => {
    const results = [movie(1, { vote_count: 344 }), movie(2, { vote_count: 15935 }), movie(3, { vote_count: 1 }), movie(4), movie(5)];
    expect(titleSuggestions(results, 'movie').map(s => s.id)).toEqual([2, 1, 3, 4, 5]);
  });

  it('a search of one type has no media_type: uses the type it searched', () => {
    expect(titleSuggestions([{ id: 1, name: 'Dorama', poster_path: '/d.jpg' }], 'tv')[0]).toMatchObject({ type: 'tv', year: '' });
  });
});
