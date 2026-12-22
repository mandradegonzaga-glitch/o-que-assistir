// Aba Gosto do perfil: desenha o que src/domain/tasteDna.js calcula
import { MEDIA_KIND, MEDIA_TYPES } from '../domain/mediaItem.js';
import { computeTasteDna, otherNamesText } from '../domain/tasteDna.js';
import { hideLifeStats, renderLifeStats } from './lifeStats.js';
import { renderTasteCard } from './tasteCard.js';
import { session } from '../state/appState.js';
import { formatCount, pluralize } from '../utils/format.js';

const titleWord = n => pluralize(n, 'título', 'títulos');

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

// A barra mede contra o gênero mais forte: contra 100% quase todas ficavam um pontinho
function genreRow(genre, strongest) {
  const label = el('span', 'dna__genre-name', genre.name);
  const value = el('span', 'dna__genre-value', `${genre.percent}%`);
  // Outros: sem barra (ela ficava maior que a do 1º gênero e parecia o destaque); diz o que entrou nele
  if (genre.id === 'other') {
    const item = el('li', 'dna__genre dna__genre--other');
    item.append(label, value, el('span', 'dna__genre-members', otherNamesText(genre.members)));
    return item;
  }
  const item = el('li', 'dna__genre');
  const track = el('span', 'dna__genre-track');
  track.setAttribute('aria-hidden', 'true');
  const fill = el('span', 'dna__genre-fill');
  fill.style.width = `${(genre.percent / strongest) * 100}%`;
  track.append(fill);
  item.append(label, value, track);
  return item;
}

function fact(term, value) {
  const box = el('div', 'dna__fact');
  box.append(el('dt', 'dna__fact-term', term), el('dd', 'dna__fact-value', value));
  return box;
}

function monthColumn(month, max) {
  const item = el('li', 'dna__month');
  // Intl.PluralRules('pt-BR') trata 0 como singular ("0 título"); zero vira "nenhum título"
  const full = `${month.label}: ${month.count === 0 ? 'nenhum título' : `${formatCount(month.count)} ${titleWord(month.count)}`}`;
  item.title = full;
  item.setAttribute('aria-label', full);
  const value = el('span', 'dna__month-value', formatCount(month.count));
  value.setAttribute('aria-hidden', 'true');
  const bar = el('span', 'dna__month-bar');
  bar.setAttribute('aria-hidden', 'true');
  const fill = el('span', 'dna__month-fill');
  // Mês sem nada vira um traço (pela classe), para a linha de base não sumir
  if (month.count > 0) fill.style.height = `${(month.count / max) * 100}%`;
  else fill.classList.add('is-empty');
  bar.append(fill);
  const label = el('span', 'dna__month-label', month.label);
  label.setAttribute('aria-hidden', 'true');
  item.append(value, bar, label);
  return item;
}

export function renderTasteDna(history = session.user.history, now = new Date()) {
  const dna = computeTasteDna(history, now);
  const empty = dna.total === 0;
  const noGenres = dna.genres.length === 0;
  renderTasteCard(history);

  const summary = document.getElementById('dna-summary');
  summary.hidden = !noGenres;
  summary.textContent = empty
    ? 'Marque títulos como assistidos para descobrir o seu gosto.'
    : 'Os títulos que você marcou ainda não têm gêneros salvos.';
  document.getElementById('dna-body').hidden = empty;
  if (empty) {
    hideLifeStats();
    return;
  }

  document.getElementById('dna-genres-box').hidden = noGenres;
  const strongest = Math.max(...dna.genres.filter(g => g.id !== 'other').map(g => g.percent));
  document.getElementById('dna-genres').replaceChildren(...dna.genres.map(g => genreRow(g, strongest)));
  const note = document.getElementById('dna-note');
  note.hidden = !dna.forming;
  note.textContent = `Seu gosto ainda está se formando: ele usa ${formatCount(dna.genreTitles)} ${titleWord(dna.genreTitles)} até agora.`;

  // Década e total já estão no ingresso
  const wins = session.user.rouletteWins;
  document.getElementById('dna-facts').replaceChildren(
    ...MEDIA_TYPES.filter(type => dna.types[type] > 0).map(type => fact(MEDIA_KIND[type].many, formatCount(dna.types[type]))),
    ...(wins > 0 ? [fact(pluralize(wins, 'Vitória na roleta', 'Vitórias na roleta'), formatCount(wins))] : []),
  );
  renderLifeStats(history);

  const max = Math.max(...dna.months.map(m => m.count));
  document.getElementById('dna-months').replaceChildren(...dna.months.map(m => monthColumn(m, max)));
}
