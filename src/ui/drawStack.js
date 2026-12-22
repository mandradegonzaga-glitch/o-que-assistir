// Parte C da vinda do O que jogar (2026-12-05): o sorteio vira uma pilha de pôsteres, como o
// .draw-shot do O que jogar (que refez o loader do clleancode). Pôsteres da mesma lista caem na
// pilha um a um, tortos; os de baixo voam para cima e o sorteado, por cima de todos, endireita,
// cresce e ganha o canhoto "Sessão de hoje" (o ingresso da etapa 5b continua nele). Depois a
// página do título sobe por cima. Antes era um baralho de ingressos (drawReveal.js, etapa 5b).
// Atrasos e curvas moram no CSS (.draw-shot); aqui só a ordem dos passos, esperando cada
// animação terminar de verdade.
import { stackTitles, scatter } from '../domain/drawStack.js';
import { getTitle } from '../domain/mediaItem.js';
import { afterAnimations } from './motion.js';
import { posterFace, reveal, showPostersWhenLoaded } from './revealStage.js';
import { TICKET_BACK } from './ticketBack.js';

// Quanto cada pôster sai do centro: o bastante para parecer uma pilha jogada, não uma bagunça
const SPREAD = { x: 28, y: 18, deg: 9 };

function shotHtml(item, index, isChosen) {
    const style = `--i:${index};--x:${scatter(SPREAD.x)}px;--y:${scatter(SPREAD.y)}px;--r:${scatter(SPREAD.deg)}deg`;
    const stub = isChosen ? '<span class="draw-shot__stub">Sessão de hoje</span>' : '';
    return `<span class="draw-shot${isChosen ? ' draw-shot--chosen' : ''}" style="${style}">${posterFace(item)}${stub}</span>`;
}

async function playStack({ item, pool }, { scene: stack, caption }) {
    const titles = stackTitles(pool, item);
    // O ingresso do clique fica embaixo da pilha
    stack.insertAdjacentHTML('beforeend', titles.map((title, i) => shotHtml(title, i, i === titles.length - 1)).join(''));
    showPostersWhenLoaded(stack);

    stack.getBoundingClientRect(); // aplica o estado inicial antes de animar
    stack.classList.add('is-dropping');
    await afterAnimations(stack);
    stack.classList.add('is-sorting');
    await afterAnimations(stack);
    stack.classList.add('is-settled');
    caption.textContent = getTitle(item);
    navigator.vibrate?.(15);
    await afterAnimations(stack);
}

// pick() devolve { item, pool }: o sorteado e a lista de onde ele saiu. Já no clique aparece o
// ingresso da marca onde os pôsteres vão cair (a lista leva uns 200 ms). Antes era um cartão vazio
// pulsando, que o usuário viu como "um pôster meio invisível" (2026-12-05).
export const drawReveal = (pick, complete) => reveal({
    opening: `<div class="draw-stack">${TICKET_BACK}</div>`,
    status: 'Sorteando…',
    pick,
    complete,
    play: playStack,
});
