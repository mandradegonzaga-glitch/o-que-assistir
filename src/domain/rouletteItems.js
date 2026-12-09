// Itens da Roleta. Antes só o nome (texto digitado); agora também id, tipo e pôster quando vêm
// de uma sugestão ou do título aberto: a roda mostra o pôster e o resultado abre o título.
export function toRouletteItem(raw) {
  if (typeof raw === 'string') return raw.trim() ? { name: raw.trim() } : null;
  if (!raw || typeof raw.name !== 'string' || !raw.name.trim()) return null;
  const item = { name: raw.name.trim() };
  if (Number.isInteger(raw.id) && (raw.type === 'movie' || raw.type === 'tv')) Object.assign(item, { id: raw.id, type: raw.type });
  if (typeof raw.poster === 'string' && raw.poster) item.poster = raw.poster;
  return item;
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
