// Parte C da vinda do O que jogar (2026-12-05): o sorteio vira uma pilha de pôsteres, como o
// .draw-shot do O que jogar (que refez o loader do clleancode). Pôsteres da mesma lista caem na
// pilha um a um, tortos; os de baixo voam para cima e o sorteado, por cima de todos, endireita,
// cresce e ganha o canhoto "Sessão de hoje" (o ingresso da etapa 5b continua nele). Depois a
// página do título sobe por cima. Antes era um baralho de ingressos (drawReveal.js, etapa 5b).
// Atrasos e curvas moram no CSS (.draw-shot); aqui só a ordem dos passos, esperando cada
// animação terminar de verdade. Com "reduzir movimento", nada disso: o título abre direto.
import { stackTitles, scatter } from '../domain/drawStack.js';
import { getTitle, tmdbImage } from '../domain/mediaItem.js';
import { escapeHtml } from '../utils/escapeHtml.js';
import { afterAnimations, prefersReducedMotion } from './motion.js';
import { TICKET_BACK } from './ticketBack.js';

// Quanto cada pôster sai do centro: o bastante para parecer uma pilha jogada, não uma bagunça
const SPREAD = { x: 28, y: 18, deg: 9 };
// Pausa para ler o nome antes da página do título subir
const HOLD = 250;

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

// Pôster menor que o da página do título: a pilha tem ~200 px e baixa 6 de uma vez
const SHOT_SIZE = 'w342';

function ensureStage() {
    let stage = document.getElementById('draw-stage');
    if (stage) return stage;
    stage = document.createElement('div');
    stage.id = 'draw-stage';
    stage.className = 'draw-stage';
    stage.hidden = true;
    stage.innerHTML = `
    <div class="draw-stack">${TICKET_BACK}</div>
    <p class="draw-stage__caption" role="status" aria-live="polite"></p>`;
    document.body.appendChild(stage);
    return stage;
}

function shotHtml(item, index, isChosen) {
    const style = `--i:${index};--x:${scatter(SPREAD.x)}px;--y:${scatter(SPREAD.y)}px;--r:${scatter(SPREAD.deg)}deg`;
    // O verso do ingresso fica por baixo até a imagem carregar (e no sorteado sem pôster, sempre):
    // a pilha cai sem esperar as imagens, que levavam ~0,6 s com rede de verdade
    const img = item.poster_path
        ? `<img class="draw-shot__img" src="${escapeHtml(tmdbImage(item.poster_path, SHOT_SIZE))}" alt="" decoding="async">`
        : '';
    const face = TICKET_BACK + img;
    const stub = isChosen ? '<span class="draw-shot__stub">Sessão de hoje</span>' : '';
    return `<span class="draw-shot${isChosen ? ' draw-shot--chosen' : ''}" style="${style}">${face}${stub}</span>`;
}

function hideStage(stage) {
    stage.hidden = true;
    stage.classList.remove('is-leaving');
    stage.querySelector('.draw-stack').className = 'draw-stack';
}

// pick(): busca e devolve { item, pool } (o sorteado e a lista de onde ele saiu), ou null se não
// achou nada (quem chama avisa). complete(item): o que só a página do título precisa (detalhes);
// corre junto com a animação, em vez de segurar a pilha. Devolve o título completo depois da
// revelação; chame endDrawReveal() quando a página dele já estiver abrindo.
export async function drawReveal(pick, complete) {
    if (prefersReducedMotion()) {
        const drawn = await pick();
        return drawn ? complete(drawn.item) : null;
    }

    const stage = ensureStage();
    const stack = stage.querySelector('.draw-stack');
    const caption = stage.querySelector('.draw-stage__caption');
    stack.className = 'draw-stack';
    // Já no clique, o ingresso da marca onde os pôsteres vão cair (a lista leva uns 200 ms). Antes era
    // um cartão vazio pulsando, que o usuário viu como "um pôster meio invisível" (2026-12-05).
    stack.innerHTML = TICKET_BACK;
    caption.textContent = 'Sorteando…';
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
    const titles = stackTitles(drawn.pool, drawn.item);
    // O ingresso do clique fica embaixo da pilha
    stack.insertAdjacentHTML('beforeend', titles.map((item, i) => shotHtml(item, i, i === titles.length - 1)).join(''));
    // A imagem só aparece inteira: até carregar, o verso do ingresso
    stack.querySelectorAll('.draw-shot__img').forEach(img => {
        if (img.complete && img.naturalWidth) img.classList.add('is-loaded');
        else img.addEventListener('load', () => img.classList.add('is-loaded'), { once: true });
    });

    stack.getBoundingClientRect(); // aplica o estado inicial antes de animar
    stack.classList.add('is-dropping');
    await afterAnimations(stack);
    stack.classList.add('is-sorting');
    await afterAnimations(stack);
    stack.classList.add('is-settled');
    caption.textContent = getTitle(drawn.item);
    navigator.vibrate?.(15);
    await afterAnimations(stack);
    await wait(HOLD);
    return full;
}

// O palco some enquanto a página do título sobe por baixo dele
export function endDrawReveal() {
    const stage = document.getElementById('draw-stage');
    if (!stage || stage.hidden) return;
    stage.classList.add('is-leaving');
    afterAnimations(stage).then(() => hideStage(stage));
}
