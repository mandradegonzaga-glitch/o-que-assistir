// Início: fileiras "Em alta" e "Lançamentos" (parte B, 2026-12-05, como no O que jogar). Antes eram
// as pílulas Top 10 e Lançamentos, que abriam a lista embaixo da busca. Seguem o tipo e os filtros
// e se refazem quando eles mudam. Setas e "Ver tudo" são de src/ui/posterRow.js.
import { isAbortError, latestSignal } from '../api/tmdb.js';
import { RELEASE_DAYS, hasLatinTitle } from '../domain/filters.js';
import { MEDIA_KIND, getTmdbEndpoint } from '../domain/mediaItem.js';
import { state } from '../state/appState.js';
import { on } from '../state/events.js';
import { escapeHtml } from '../utils/escapeHtml.js';
import { discoverRequest, fetchDiscover } from './filters.js';
import { resultItems } from './resultItems.js';
import { fillPosterRow, initPosterRow, posterListHtml } from '../ui/posterRow.js';

const LIST_SIZE = 20;

function releasesNote() {
  const endpoint = getTmdbEndpoint(state.type);
  const days = RELEASE_DAYS[endpoint];
  return endpoint === 'movie'
    ? `Chegaram ao streaming e ao aluguel nos últimos ${days} dias`
    : `${MEDIA_KIND[state.type].many} que estrearam nos últimos ${days} dias`;
}

// Em alta: os mais populares com votos suficientes, sem duração, pessoa nem "só no meu streaming".
// Lançamentos: o que chegou nas últimas semanas, com os mesmos filtros de gênero, clima e plataforma.
const ROWS = [
  {
    id: 'trending-row',
    request: () => discoverRequest({ duration: '', personId: null, minVotes: 100, streaming: false }),
    rank: true,
    empty: 'Nada em alta com esses filtros',
  },
  {
    id: 'releases-row',
    request: () => discoverRequest({ duration: '', yearFrom: '', yearTo: '', minVotes: 0, releases: { today: new Date() } }),
    keep: hasLatinTitle,
    note: releasesNote,
    empty: 'Nenhum lançamento com esses filtros nas últimas semanas',
  },
];

const message = text => `<li class="home-row__empty">${escapeHtml(text)}</li>`;

async function loadRow({ id, request, rank = false, keep = () => true, note, empty }) {
  const row = document.getElementById(id);
  const type = state.type;
  row.setAttribute('aria-busy', 'true');
  let html;
  try {
    const data = await fetchDiscover(request(), 1, { signal: latestSignal(id) });
    const items = resultItems((data.results || []).filter(keep).slice(0, LIST_SIZE), { type, rank });
    html = items.length ? posterListHtml(items) : message(empty);
    if (note) row.querySelector('.home-row__note').textContent = items.length ? note() : '';
  } catch (e) {
    if (isAbortError(e)) return; // outro pedido (filtro novo) tomou o lugar deste
    console.error(e);
    html = message('Não deu para carregar agora. Tente de novo daqui a pouco.');
  }
  fillPosterRow(row, html);
  row.setAttribute('aria-busy', 'false');
}

const loadAll = () => ROWS.forEach(loadRow);

export function initHomeLists() {
  ROWS.forEach(({ id }) => initPosterRow(document.getElementById(id)));
  on('filters:changed', loadAll);
  on('type:changed', loadAll);
  loadAll();
}
