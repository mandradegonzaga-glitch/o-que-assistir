// Itens da Roleta. Antes só o nome (texto digitado); agora também id, tipo e pôster quando vêm
// de uma sugestão, do título aberto ou do Match: a roda mostra o pôster e o resultado abre o título.
import { getTitle, getTmdbEndpoint } from './mediaItem.js';

export function toRouletteItem(raw) {
  if (typeof raw === 'string') return raw.trim() ? { name: raw.trim() } : null;
  if (!raw || typeof raw.name !== 'string' || !raw.name.trim()) return null;
  const item = { name: raw.name.trim() };
  if (Number.isInteger(raw.id) && (raw.type === 'movie' || raw.type === 'tv')) Object.assign(item, { id: raw.id, type: raw.type });
  if (typeof raw.poster === 'string' && raw.poster) item.poster = raw.poster;
  return item;
}

// Título no formato do TMDB → opção da roda. Os que não trazem `media_type` (Match, Descobrir)
// são do tipo escolhido na sessão.
export function titleToRouletteItem(title, appType = title.media_type) {
  return toRouletteItem({ name: getTitle(title), id: title.id, type: getTmdbEndpoint(appType), poster: title.poster_path });
}

export const normalizeRouletteItems = list => (Array.isArray(list) ? list.map(toRouletteItem).filter(Boolean) : []);

// O mesmo título pelo id e tipo; nomes digitados, pelo nome
export function isSameRouletteItem(a, b) {
  if (a.id && b.id) return a.id === b.id && a.type === b.type;
  return a.name === b.name;
}

// Encher a roda com o que já está no app (captação de 2026-12-08): até este total de opções, para
// os nomes ainda caberem nas fatias. Quem digita pode passar disso.
export const ROULETTE_FILL_LIMIT = 8;

// O que entra ao encher: os candidatos na ordem dada, sem os que já estão na roda nem repetidos,
// até a roda chegar ao limite
export function fillRoulette(current, candidates, limit = ROULETTE_FILL_LIMIT) {
  const added = [];
  for (const item of candidates) {
    if (current.length + added.length >= limit) break;
    if (![...current, ...added].some(i => isSameRouletteItem(i, item))) added.push(item);
  }
  return added;
}
