// Cine-batalha: 8 títulos dos filtros escolhidos, de dois em dois, até sobrar um.
// O campeão abre como um sorteio (vai para o histórico de sorteios).
import { openModal, closeModal, isModalOpen } from '../ui/modals.js';
import { IMG_URL } from '../config/constants.js';
import { beatenByChampion, bracketStages, champion, choose, currentPair, isDone, stageLabel, startBattle } from '../domain/battle.js';
import { session, state } from '../state/appState.js';
import { showToast } from '../ui/feedback.js';
import { formatRating, joinMeta } from '../utils/format.js';
import { sortearFilme, withDetails } from './discover.js';
import { discoverRequest, fetchRandomPage, filtersSummary } from './filters.js';
import { shuffle } from '../utils/shuffle.js';
import { getYear, getTitle } from '../domain/mediaItem.js';
import { registerActions } from '../ui/actions.js';
import { posterEl } from '../ui/icons.js';
import { mountBracket } from '../ui/bracket.js';
import { lettersHtml } from '../ui/letterReveal.js';
import { afterAnimations, prefersReducedMotion } from '../ui/motion.js';
import { flyImage } from '../ui/saveFlight.js';
import { openDrawn } from './sorteioHistory.js';
import { whileBusy } from '../ui/busy.js';

let battle = null;
let bracket = null; // a chave desenhada desta batalha
let past = []; // como estava antes de cada voto: "Voltar" desfaz um por vez, até o começo


// Títulos bons e conhecidos, sem o que a pessoa já viu ou bloqueou, em ordem aleatória
async function loadPool() {
  const seen = new Set([...(session.user?.history || []).map(h => h.id), ...session.blacklist]);
  const pool = await fetchRandomPage(discoverRequest({ minVotes: 300 }), { min: 8, keep: item => item.poster_path && !seen.has(item.id) });
  return shuffle(pool).map(item => ({ ...item, media_type: state.type }));
}

// Cada lado: o pôster vota; a sinopse aparece por cima dele ao passar o mouse (ou com o foco do
// teclado) e, no toque, pelo botão "Sinopse" embaixo, que não vota
function fighter(item, side) {
  const card = document.createElement('div');
  card.className = 'battle__card';
  const synopsisId = `battle-synopsis-${side}`;

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'battle__fighter';
  btn.dataset.action = 'battleChoose';
  btn.dataset.arg = String(side);
  btn.setAttribute('aria-label', `Escolher ${getTitle(item)}`);
  btn.setAttribute('aria-describedby', synopsisId);
  const poster = document.createElement('span');
  poster.className = 'battle__poster';
  const img = posterEl(item.poster_path, { lazy: false });
  const synopsis = document.createElement('span');
  synopsis.className = 'battle__synopsis';
  synopsis.id = synopsisId;
  synopsis.textContent = (item.overview || '').trim() || 'Sem sinopse em português.';
  poster.append(img, synopsis);
  const name = document.createElement('span');
  name.className = 'battle__name';
  name.textContent = getTitle(item);
  const meta = document.createElement('span');
  meta.className = 'battle__meta';
  meta.textContent = joinMeta([getYear(item), `★ ${formatRating(item.vote_average)}`]);
  btn.append(poster, name, meta);

  const info = document.createElement('button');
  info.type = 'button';
  info.className = 'battle__info';
  info.dataset.action = 'battleSynopsis';
  info.dataset.arg = String(side);
  info.setAttribute('aria-expanded', 'false');
  info.setAttribute('aria-controls', synopsisId);
  info.setAttribute('aria-label', `Sinopse de ${getTitle(item)}`);
  info.textContent = 'Sinopse';

  card.append(btn, info);
  return card;
}

// Toque: mostra ou esconde a sinopse daquele lado, sem votar
function battleSynopsis(side) {
  const info = document.querySelector(`#battle-arena .battle__info[data-arg="${side}"]`);
  if (!info) return;
  const open = info.getAttribute('aria-expanded') !== 'true';
  info.setAttribute('aria-expanded', String(open));
  info.textContent = open ? 'Esconder' : 'Sinopse';
  info.closest('.battle__card').classList.toggle('is-reading', open);
}

const listNames = new Intl.ListFormat('pt-BR'); // "A, B e C"

// Devolve onde o vencedor do último voto foi parar: a vaga na chave ou, na final, o pôster do campeão
function render({ focus = true } = {}) {
  const arena = document.getElementById('battle-arena');
  const done = isDone(battle);
  document.getElementById('battle-stage').textContent = done ? 'Campeão' : stageLabel(battle);
  const filled = bracket.update(bracketStages(battle));
  document.getElementById('battle-undo').hidden = past.length === 0;
  document.getElementById('battle-result').hidden = !done;
  document.querySelector('#modal-battle .battle__hint').hidden = done;
  arena.hidden = done;

  if (done) {
    const winner = champion(battle);
    document.getElementById('battle-champion-img').src = IMG_URL + winner.poster_path;
    document.getElementById('battle-champion-name').innerHTML = lettersHtml(getTitle(winner));
    document.getElementById('battle-champion-path').textContent = `Passou por ${listNames.format(beatenByChampion(battle).map(getTitle))}`;
    if (focus) document.getElementById('battle-open').focus();
    return document.getElementById('battle-champion-img');
  }
  const [a, b] = currentPair(battle);
  const vs = document.createElement('span');
  vs.className = 'battle__vs';
  vs.setAttribute('aria-hidden', 'true');
  vs.textContent = 'VS';
  arena.replaceChildren(fighter(a, 0), vs, fighter(b, 1));
  if (focus) arena.querySelector('.battle__fighter').focus();
  return filled;
}

function abrirBatalha() {
  return whileBusy(document.getElementById('btn-batalha'), async () => {
    const next = startBattle(await loadPool());
    if (!next) {
      showToast('Poucos títulos com esses filtros para uma batalha. Tente tirar algum filtro.', 'error');
      return;
    }
    battle = next;
    past = [];
    bracket = mountBracket(document.getElementById('battle-track'), bracketStages(battle));
    document.getElementById('battle-filters').textContent = filtersSummary();
    const wasOpen = isModalOpen('modal-battle');
    render({ focus: wasOpen });
    if (!wasOpen) openModal('modal-battle');
  }, { failure: 'Erro na API.' });
}

function battleChoose(side) {
  if (!battle || isDone(battle)) return;
  const next = choose(battle, Number(side));
  if (next === battle) return;
  const posters = [...document.querySelectorAll('#battle-arena .battle__poster img')];
  const from = posters.map(img => img.getBoundingClientRect()); // medir antes de a dupla seguinte entrar
  past.push(battle);
  battle = next;
  const target = render();
  waitForMouse();
  if (prefersReducedMotion()) return;
  const winner = Number(side);
  fadeLoser(posters[1 - winner], from[1 - winner]);
  flyWinner(posters[winner], from[winner], target);
}

// Depois do voto o mouse está parado sobre o pôster que acabou de chegar: a sinopse só aparece
// quando ele se mexer, senão cobriria a dupla nova antes de ela ser vista
function waitForMouse() {
  const arena = document.getElementById('battle-arena');
  arena.classList.add('is-fresh');
  arena.addEventListener('pointermove', () => arena.classList.remove('is-fresh'), { once: true });
}

// O voto vale na hora e a dupla seguinte já entra: a saída da anterior é só imagem, por cima.
// Assim ninguém espera a animação para votar de novo.
async function fadeLoser(img, rect) {
  const ghost = document.createElement('img');
  ghost.src = img.src;
  ghost.alt = '';
  ghost.className = 'battle__ghost';
  Object.assign(ghost.style, { left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px` });
  document.body.append(ghost);
  await afterAnimations(ghost);
  ghost.remove();
}

async function flyWinner(img, rect, target) {
  const to = target.getBoundingClientRect();
  target.classList.add('is-landing');
  await flyImage(rect, to, img.src, { cls: 'save-flight--vote', endScale: to.width / rect.width });
  target.classList.remove('is-landing');
}

// Desfaz o último voto (também depois do campeão, ou entre fases); o foco volta ao primeiro pôster
function battleUndo() {
  if (!past.length) return;
  battle = past.pop();
  render(); // o foco vai para o primeiro pôster da dupla que voltou, e a fase é anunciada
}

async function battleOpenChampion() {
  const winner = champion(battle);
  if (!winner) return;
  closeModal('modal-battle');
  openDrawn(await withDetails(winner), { again: sortearFilme });
}

registerActions({
  click: {
    abrirBatalha,
    battleOpenChampion,
    battleChoose: el => battleChoose(el.dataset.arg),
    battleSynopsis: el => battleSynopsis(el.dataset.arg),
    battleUndo,
  },
});
