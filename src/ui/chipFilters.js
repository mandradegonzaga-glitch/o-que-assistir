// Fileira de filtros do Início (parte B, 2026-12-05, como no O que jogar): cada pílula abre o
// painel dela logo embaixo, com as fichas do filtro; "+ filtros" junta Clima, Nota e o resto.
// Tocar numa ficha escolhe no <select> escondido, como a pessoa faria; app/filters.js aplica as
// regras e avisa 'filters:changed', e só aí as fichas e as pílulas se redesenham.
import { featuredProviderLogos } from '../api/providerLogos.js';
import { IMG_URL } from '../config/constants.js';
import { MAIN_GENRE_IDS } from '../domain/genres.js';
import { state } from '../state/appState.js';
import { escapeHtml } from '../utils/escapeHtml.js';
import { on } from '../state/events.js';
import { filterField } from './filterFields.js';
import { CHOOSE_PROVIDERS_VALUE as CHOOSE, MY_PROVIDERS_VALUE } from '../domain/filters.js';

// Nomes curtos para caber na pílula; o resto usa o texto da própria opção
const LABELS = {
  'input-mood': { '': 'Qualquer', leve: 'Leve e divertido', chorar: 'Para chorar', imaginacao: 'Imaginação' },
  'input-genero': { '': 'Todos' },
  'input-provider': { '': 'Todas', [MY_PROVIDERS_VALUE]: 'Minhas plataformas' },
  'duration-select': { '': 'Qualquer', short: 'Até 1h30', medium: '1h30 a 2h', long: 'Mais de 2h' },
  'input-rating': { '': 'Qualquer', 6: '★ 6+', 7: '★ 7+', 8: '★ 8+' },
};

// Gêneros à vista antes do "Ver todos"; o escolhido aparece sempre
const MAIN_GENRES = [...MAIN_GENRE_IDS.map(String), 'natal'];

const providerLogos = new Map(); // id → caminho do logo no TMDB
const renderers = new Map();

function labelOf(selectId, option) {
  return LABELS[selectId]?.[option.value] ?? option.textContent.trim();
}

function chipHtml(selectId, option, checked) {
  const label = labelOf(selectId, option);
  const logo = selectId === 'input-provider' ? providerLogos.get(option.value) : null;
  const attrs = `type="button" role="radio" aria-checked="${checked}" tabindex="${checked ? 0 : -1}" data-value="${escapeHtml(option.value)}"`;
  if (logo) {
    return `<button ${attrs} class="chip chip--logo" aria-label="${escapeHtml(label)}" title="${escapeHtml(label)}"><img src="${IMG_URL + logo}" alt="" width="40" height="40" loading="lazy"></button>`;
  }
  return `<button ${attrs} class="chip">${escapeHtml(label)}</button>`;
}

function render(select, group) {
  const id = select.id;
  const options = [...select.options];
  const choices = options.filter(o => o.value !== CHOOSE);
  let shown = choices;
  let more = '';
  if (id === 'input-genero' && group.dataset.expanded !== 'true') {
    shown = choices.filter(o => o.value === '' || MAIN_GENRES.includes(o.value) || o.value === select.value);
    const hiddenCount = choices.length - shown.length;
    if (hiddenCount > 0) more = `<button type="button" class="chip chip--more" data-chips-expand aria-expanded="false">Ver todos (+${hiddenCount})</button>`;
  } else if (id === 'input-genero') {
    more = '<button type="button" class="chip chip--more" data-chips-expand aria-expanded="true">Ver menos</button>';
  }
  // "Escolher/Editar minhas plataformas" não é um filtro: leva ao perfil (app/filters.js cuida)
  const choose = options.find(o => o.value === CHOOSE);
  const chooseHtml = choose
    ? `<button type="button" class="chip chip--more" data-value="${CHOOSE}">${/^Editar/.test(choose.textContent) ? 'Editar minhas' : 'Escolher minhas'}</button>`
    : '';
  const current = select.value;
  group.innerHTML = shown.map(o => chipHtml(id, o, o.value === current)).join('');
  refreshFilterPills();
  // As ações ficam fora do radiogroup: as setas andam só entre as opções
  const extras = group.nextElementSibling?.classList.contains('chip-extras') ? group.nextElementSibling : null;
  const extraHtml = more + chooseHtml;
  if (extraHtml) {
    const box = extras || Object.assign(document.createElement('div'), { className: 'chip-extras' });
    box.innerHTML = extraHtml;
    if (!extras) group.after(box);
  } else {
    extras?.remove();
  }
}

function setValue(select, value) {
  select.value = value;
  select.dispatchEvent(new Event('change', { bubbles: true }));
}

function enhance(group) {
  const select = document.getElementById(group.dataset.chipsFor);
  if (!select) return;
  const draw = () => render(select, group);
  renderers.set(select.id, draw);

  // As opções mudam sozinhas ("Minhas plataformas" aparece e some)
  new MutationObserver(draw).observe(select, { childList: true, subtree: true, characterData: true });

  const field = group.closest('.chip-field');
  field.addEventListener('click', e => {
    if (e.target.closest('[data-chips-expand]')) {
      const open = group.dataset.expanded !== 'true';
      group.dataset.expanded = String(open);
      draw();
      field.querySelector('[data-chips-expand]')?.focus();
      return;
    }
    const chip = e.target.closest('.chip[data-value]');
    if (!chip) return;
    const value = chip.dataset.value;
    // Tocar de novo na pílula escolhida volta para "qualquer"
    const next = value !== '' && value !== CHOOSE && value === select.value ? '' : value;
    setValue(select, next);
    if (value !== CHOOSE) field.querySelector(`.chip[data-value="${CSS.escape(next)}"]`)?.focus();
  });
  draw();
}

// Logos dos serviços em destaque; sem eles, ficam os nomes
async function loadProviderLogos() {
  (await featuredProviderLogos()).forEach((logo, id) => providerLogos.set(id, logo));
  renderers.get('input-provider')?.();
}

// "+ filtros": quantos estão ativos lá dentro aparece na pílula, mesmo fechado
function moreCount() {
  const { personId, similar, yearFrom, yearTo } = state.filters;
  return [
    filterField('mood')?.value,
    filterField('rating')?.value,
    personId,
    similar,
    countryActive(),
    yearFrom || yearTo,
  ].filter(Boolean).length;
}

// Dorama, anime e novela já têm a origem deles: o país fica desligado e não conta
function countryActive() {
  const country = filterField('country');
  return Boolean(country && !country.disabled && country.value);
}

const menuPills = () => document.querySelectorAll('.filter-bar .filter-pill--menu');
const panelOf = pill => document.getElementById(pill.getAttribute('aria-controls'));

// Cada pílula diz o que está valendo nela ("Terror" no lugar de "Gênero")
export function refreshFilterPills() {
  let active = 0;
  menuPills().forEach(pill => {
    const select = panelOf(pill)?.querySelector('[data-chips-for]');
    const value = pill.querySelector('.filter-pill__value');
    if (!value) return;
    const field = select && document.getElementById(select.dataset.chipsFor);
    const option = field?.value ? field.selectedOptions[0] : null;
    value.textContent = option ? labelOf(field.id, option) : value.dataset.empty;
    pill.classList.toggle('is-active', Boolean(option));
    if (option) active++;
  });
  const count = moreCount();
  const badge = document.getElementById('more-filters-count');
  if (badge) {
    badge.hidden = count === 0;
    badge.textContent = String(count);
    document.getElementById('filter-more').classList.toggle('is-active', count > 0);
  }
  const clear = document.getElementById('filters-clear');
  if (clear) clear.hidden = active + count === 0;
}


// Um painel por vez, logo embaixo da fileira
function setPanel(pill) {
  menuPills().forEach(other => {
    const open = other === pill;
    other.setAttribute('aria-expanded', String(open));
    panelOf(other).hidden = !open;
  });
}

function initPanels() {
  menuPills().forEach(pill => pill.addEventListener('click', () => {
    setPanel(pill.getAttribute('aria-expanded') === 'true' ? null : pill);
  }));
  const area = document.querySelector('.home-filters');
  area?.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    const open = [...menuPills()].find(p => p.getAttribute('aria-expanded') === 'true');
    if (!open) return;
    setPanel(null);
    open.focus();
  });
  // Tocar fora fecha. O caminho do clique é o de quando ele aconteceu: tocar numa ficha redesenha
  // as fichas e o alvo já saiu da página quando este ouvinte roda
  document.addEventListener('click', e => {
    if (area && !e.composedPath().includes(area)) setPanel(null);
  });
}

export function initChipFilters() {
  document.querySelectorAll('.chip-group[data-chips-for]').forEach(enhance);

  on('filters:changed', () => {
    renderers.forEach(draw => draw());
    refreshFilterPills();
  });
  on('type:changed', refreshFilterPills);
  initPanels();
  loadProviderLogos();
}
