// Cartão "Seu gosto" no alto da aba Gosto: desenha o que src/domain/tasteCard.js calcula, busca no
// TMDB o que combina e gera a imagem para compartilhar.
import { tmdbGet } from '../api/tmdb.js';
import { getTitle } from '../domain/mediaItem.js';
import { displayName } from '../domain/profileName.js';
import { matchRequest, tasteCard, unseenMatches } from '../domain/tasteCard.js';
import { session } from '../state/appState.js';
import { registerActions } from '../ui/actions.js';
import { whileBusy } from '../ui/busy.js';
import { canShareFiles, download, toBlob } from '../ui/canvasImage.js';
import { showToast } from '../ui/feedback.js';
import { posterImg } from '../ui/icons.js';
import { setPosterAmbient } from '../ui/posterAmbient.js';
import { escapeHtml } from '../utils/escapeHtml.js';
import { drawTasteCard } from './tasteCardImage.js';

const IMAGE_NAME = 'meu-gosto.png';
const LOADING = '<span class="taste-card__poster"></span>';

let shown = null; // { card, matches } do cartão na tela, para a imagem sair igual
let renderId = 0;

function cardHtml(card) {
  return `
    <div class="taste-card__body">
      <div class="poster-ambient" aria-hidden="true"></div>
      <h3 class="taste-card__line" id="taste-title">${escapeHtml(card.line.you)}</h3>
      ${card.decade && `<p class="taste-card__decade">${escapeHtml(card.decade)}</p>`}
      <div class="taste-card__matches-wrap">
        <p class="taste-card__label">Combina com você</p>
        <ul class="taste-card__matches" aria-busy="true"></ul>
      </div>
    </div>
    <button type="button" class="btn-outline w-full" data-action="shareTasteCard"><span class="btn-label">Compartilhar meu gosto</span></button>`;
}

function matchHtml(movie) {
  const name = escapeHtml(getTitle(movie));
  return `<button type="button" class="taste-card__poster" data-action="carregarDetalhes" data-id="${movie.id}" data-media="movie" aria-label="Abrir ${name}">${posterImg(movie.poster_path, { lazy: false })}</button>`;
}

// Em leque: --side é a distância até o meio (-1, 0, 1), e o do meio fica por cima
const fanHtml = posters => posters
  .map((html, i) => ({ html, side: i - (posters.length - 1) / 2 }))
  .map(({ html, side }) => `<li style="--side:${side};z-index:${3 - Math.ceil(Math.abs(side))}">${html}</li>`)
  .join('');

async function loadMatches(el, history, id) {
  const { path, params } = matchRequest(shown.card.matchGenre);
  const list = el.querySelector('.taste-card__matches');
  list.innerHTML = fanHtml([LOADING, LOADING, LOADING]);
  try {
    const data = await tmdbGet(path, params);
    if (id !== renderId) return; // o perfil foi redesenhado enquanto buscava
    shown.matches = unseenMatches(data?.results, history);
  } catch (e) {
    console.error('Erro ao buscar o que combina com o gosto:', e); // o cartão segue sem "Combina com você"
    if (id !== renderId) return;
  }
  list.innerHTML = fanHtml(shown.matches.map(matchHtml));
  list.removeAttribute('aria-busy');
  el.querySelector('.taste-card__matches-wrap').hidden = shown.matches.length === 0;
}

export function renderTasteCard(history) {
  const el = document.getElementById('taste-card');
  const card = tasteCard(history, { name: session.userProfile && displayName(session.userProfile) });
  shown = { card, matches: [] };
  el.hidden = !card;
  const id = ++renderId;
  if (!card) {
    el.replaceChildren();
    return;
  }
  el.innerHTML = cardHtml(card);
  setPosterAmbient(el.querySelector('.poster-ambient'), card.posterPath);
  loadMatches(el, history, id);
}

// Celular: o compartilhar do sistema leva a imagem. Computador (ou sem esse recurso): baixa.
function shareTasteCard(button) {
  return whileBusy(button, async () => {
    const blob = await toBlob(await drawTasteCard(shown.card, shown.matches));
    const file = new File([blob], IMAGE_NAME, { type: 'image/png' });
    if (canShareFiles(file)) {
      try {
        await navigator.share({ files: [file], title: shown.card.title });
        return;
      } catch (e) {
        if (e.name === 'AbortError') return;
      }
    }
    download(blob, IMAGE_NAME);
    showToast('Cartão baixado');
  }, { label: 'Gerando…', failure: 'Não foi possível gerar o cartão. Tente de novo.' });
}

registerActions({
  click: {
    shareTasteCard,
  },
});
