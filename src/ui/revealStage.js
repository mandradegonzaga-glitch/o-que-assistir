// O palco escuro das revelações: o sorteio em pilha (drawStack.js), o eclipse da Sessão às escuras
// (eclipse.js) e a carta do Surpreenda-me (surpriseCard.js). Aqui fica o que as três têm em comum:
// abrir na hora do clique, fechar se a busca falhar ou vier vazia, esperar os detalhes do título e
// sair quando a página dele sobe. Cada uma só diz o que aparece e em que ordem.
// Com "reduzir movimento", nada disso: o título abre direto.
import { tmdbImage } from '../domain/mediaItem.js';
import { escapeHtml } from '../utils/escapeHtml.js';
import { afterAnimations, prefersReducedMotion } from './motion.js';
import { TICKET_BACK } from './ticketBack.js';

// Pausa para ler o nome antes da página do título subir
const HOLD = 250;
// Pôster menor que o da página do título: no palco ele tem ~200 px, e o sorteio baixa 6 de uma vez
const POSTER_SIZE = 'w342';

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

function ensureStage() {
    let stage = document.getElementById('draw-stage');
    if (stage) return stage;
    stage = document.createElement('div');
    stage.id = 'draw-stage';
    stage.className = 'draw-stage';
    stage.hidden = true;
    stage.innerHTML = '<div class="draw-stage__scene"></div><p class="draw-stage__caption" role="status" aria-live="polite"></p>';
    document.body.appendChild(stage);
    return stage;
}

function hideStage(stage) {
    stage.hidden = true;
    stage.classList.remove('is-leaving');
    stage.querySelector('.draw-stage__scene').replaceChildren();
}

// O pôster com o verso do ingresso por baixo até a imagem carregar (e sem pôster, sempre): a cena
// começa sem esperar as imagens, que levavam ~0,6 s com rede de verdade
export function posterFace(item) {
    const img = item.poster_path
        ? `<img class="reveal-poster" src="${escapeHtml(tmdbImage(item.poster_path, POSTER_SIZE))}" alt="" decoding="async">`
        : '';
    return TICKET_BACK + img;
}

// A imagem só aparece inteira. Chamar depois de pôr o posterFace na página.
export function showPostersWhenLoaded(root) {
    root.querySelectorAll('.reveal-poster').forEach(img => {
        if (img.complete && img.naturalWidth) img.classList.add('is-loaded');
        else img.addEventListener('load', () => img.classList.add('is-loaded'), { once: true });
    });
}

// opening: o que aparece já no clique. pick(): busca e devolve { item, ... }, ou null se não achou
// nada (quem chama avisa). complete(item): o que só a página do título precisa (detalhes); corre
// junto com a animação, em vez de segurá-la. play(drawn, { scene, caption }): a revelação.
// Devolve o título completo; chame endReveal() quando a página dele já estiver abrindo.
export async function reveal({ opening, status, pick, complete, play }) {
    if (prefersReducedMotion()) {
        const drawn = await pick();
        return drawn ? complete(drawn.item) : null;
    }

    const stage = ensureStage();
    const scene = stage.querySelector('.draw-stage__scene');
    const caption = stage.querySelector('.draw-stage__caption');
    scene.innerHTML = opening;
    caption.textContent = status;
    stage.classList.remove('is-leaving');
    stage.hidden = false;

    let drawn;
    try {
        drawn = await pick();
    } catch (e) {
        hideStage(stage);
        throw e;
    }
    if (!drawn) {
        hideStage(stage);
        return null;
    }

    const full = complete(drawn.item);
    await play(drawn, { scene: scene.firstElementChild, caption });
    await wait(HOLD);
    return full;
}

// O palco some enquanto a página do título sobe por baixo dele
export function endReveal() {
    const stage = document.getElementById('draw-stage');
    if (!stage || stage.hidden) return;
    stage.classList.add('is-leaving');
    afterAnimations(stage).then(() => hideStage(stage));
}
