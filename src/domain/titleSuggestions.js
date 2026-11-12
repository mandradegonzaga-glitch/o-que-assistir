// Sugestões de títulos enquanto se digita (busca do Início e Roleta; pedido do usuário em
// 2026-11-12). Lógica pura: quem pesquisa no TMDB e desenha é src/ui/titleSuggest.js.
import { getTitle, getYear } from './mediaItem.js';

export const SUGGESTION_MIN_CHARS = 2;
export const MAX_SUGGESTIONS = 5;

// Pessoas e títulos sem pôster ficam de fora. Os mais conhecidos (mais votos) vêm primeiro: o TMDB
// acha palavras inteiras e põe os obscuros na frente ("dun": A Iniciação antes de Duna). No empate,
// a ordem do TMDB. Uma pesquisa de um tipo só (/search/movie) não traz media_type: vale o pesquisado.
export function titleSuggestions(results, searchedType) {
  return (results || [])
    .filter(r => r?.poster_path && r.media_type !== 'person')
    .map((r, i) => ({ r, i }))
    .sort((a, b) => (b.r.vote_count || 0) - (a.r.vote_count || 0) || a.i - b.i)
    .map(({ r }) => r)
    .slice(0, MAX_SUGGESTIONS)
    .map(r => ({ id: r.id, name: getTitle(r), year: getYear(r) || '', poster: r.poster_path, type: r.media_type || searchedType }));
}
