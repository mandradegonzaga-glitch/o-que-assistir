// Início: fileiras "Em alta" e "Lançamentos" (parte B, 2026-12-05, como no O que jogar). Antes eram
// as pílulas Top 10 e Lançamentos, que abriam a lista embaixo da busca. Seguem o tipo e os filtros
// e se refazem quando eles mudam. No computador mostram 5 pôsteres por vez e as setas passam 5
// (pedido do usuário, sem barra de rolagem); no celular, arrastar. "Ver tudo" mostra a lista
// inteira em grade, ali mesmo.
import { isAbortError, latestSignal } from '../api/tmdb.js';
import { RELEASE_DAYS, hasLatinTitle } from '../domain/filters.js';
import { MEDIA_KIND, getTmdbEndpoint } from '../domain/mediaItem.js';
import { state } from '../state/appState.js';
import { on } from '../state/events.js';
import { prefersReducedMotion } from '../ui/motion.js';
import { escapeHtml } from '../utils/escapeHtml.js';
import { discoverRequest, fetchDiscover } from './filters.js';
import { resultItems } from './resultItems.js';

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
  const list = row.querySelector('.home-row__list');
  const type = state.type;
  row.setAttribute('aria-busy', 'true');
  try {
    const data = await fetchDiscover(request(), 1, { signal: latestSignal(id) });
    const items = resultItems((data.results || []).filter(keep).slice(0, LIST_SIZE), { type, rank });
    list.innerHTML = items.length ? items.map(html => `<li>${html}</li>`).join('') : message(empty);
    if (note) row.querySelector('.home-row__note').textContent = items.length ? note() : '';
    list.scrollLeft = 0; // lista nova começa do 1º
    heading.delete(list);
  } catch (e) {
    if (isAbortError(e)) return; // outro pedido (filtro novo) tomou o lugar deste
    console.error(e);
    list.innerHTML = message('Não deu para carregar agora. Tente de novo daqui a pouco.');
  }
  row.setAttribute('aria-busy', 'false');
  updateArrows(row);
}

// As setas valem o que cabe na tela: uma página de 5 (a largura visível mais o espaço entre dois).
// Dois toques rápidos contam a partir da página para onde a fileira já ia, não do meio do caminho.
const heading = new WeakMap();

function page(list, direction) {
  const style = getComputedStyle(list);
  const visible = list.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  const step = visible + parseFloat(style.columnGap || 0);
  const at = (heading.get(list) ?? list.scrollLeft) / step;
  const index = direction > 0 ? Math.floor(at + 0.01) + 1 : Math.ceil(at - 0.01) - 1;
  const left = Math.min(Math.max(index * step, 0), list.scrollWidth - list.clientWidth);
  heading.set(list, left);
  list.scrollTo({ left, behavior: prefersReducedMotion() ? 'instant' : 'smooth' });
}

function updateArrows(row) {
  const list = row.querySelector('.home-row__list');
  const end = list.scrollWidth - list.clientWidth;
  row.querySelector('.home-row__prev').disabled = list.scrollLeft <= 1;
  row.querySelector('.home-row__next').disabled = list.scrollLeft >= end - 1;
}

const loadAll = () => ROWS.forEach(loadRow);

function toggleExpanded(button) {
  const open = button.getAttribute('aria-expanded') !== 'true';
  button.setAttribute('aria-expanded', String(open));
  button.textContent = open ? 'Ver menos' : 'Ver tudo';
  button.closest('.home-row').classList.toggle('is-expanded', open);
}

export function initHomeLists() {
  ROWS.forEach(({ id }) => {
    const row = document.getElementById(id);
    const list = row.querySelector('.home-row__list');
    row.querySelector('.home-row__more').addEventListener('click', e => toggleExpanded(e.currentTarget));
    row.querySelector('.home-row__prev').addEventListener('click', () => page(list, -1));
    row.querySelector('.home-row__next').addEventListener('click', () => page(list, 1));
    list.addEventListener('scroll', () => updateArrows(row), { passive: true });
    list.addEventListener('scrollend', () => heading.delete(list));
    new ResizeObserver(() => updateArrows(row)).observe(list);
  });
  on('filters:changed', loadAll);
  on('type:changed', loadAll);
  loadAll();
}
