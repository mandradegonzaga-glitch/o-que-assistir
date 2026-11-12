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
