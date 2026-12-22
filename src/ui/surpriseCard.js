// Revelação do Surpreenda-me (etapa 6 parte 2, 2026-12-21): o ingresso da marca do clique vira a
// carta que diz por que o título saiu ("Fora da sua zona de conforto", o gênero) e, depois de dar
// tempo de ler, ela gira e mostra o pôster. Tempos e curvas no CSS (.surprise-card).
import { getTitle } from '../domain/mediaItem.js';
import { escapeHtml } from '../utils/escapeHtml.js';
import { lettersHtml } from './letterReveal.js';
import { afterAnimations } from './motion.js';
import { posterFace, reveal, showPostersWhenLoaded } from './revealStage.js';
import { TICKET_BACK } from './ticketBack.js';

export const SURPRISE_REASON = 'Fora da sua zona de conforto';

// A palavra mais comprida decide o tamanho da letra: "Documentário" não pode passar da carta
const longestWord = text => Math.max(...text.split(' ').map(word => word.length));

const reasonFace = genre => `
    <span class="ticket-back surprise-card__reason">
        <span class="surprise-card__why">${SURPRISE_REASON}</span>
        <span class="ticket-back__brand" style="--letters:${longestWord(genre)}">${escapeHtml(genre)}</span>
        <span class="ticket-back__stub">Surpresa</span>
    </span>`;

async function playCard({ item, genre }, { scene: card, caption }) {
    card.querySelector('.surprise-card__front').insertAdjacentHTML('beforeend', reasonFace(genre));
    card.querySelector('.surprise-card__back').innerHTML = posterFace(item);
    showPostersWhenLoaded(card);
    // O motivo está na carta; aqui, só para quem ouve a tela
    caption.innerHTML = `<span class="sr-only">${SURPRISE_REASON}: ${escapeHtml(genre)}</span>`;
    await afterAnimations(card); // o motivo aparece e fica o tempo de ler
    card.classList.add('is-flipped');
    await afterAnimations(card);
    caption.innerHTML = lettersHtml(getTitle(item));
    navigator.vibrate?.(15);
    await afterAnimations(caption);
}

// pick() devolve { item, genre }: o sorteado e o nome do gênero que a pessoa quase nunca vê
export const surpriseReveal = (pick, complete) => reveal({
    opening: `<div class="surprise-card" aria-hidden="true">
        <span class="surprise-card__front">${TICKET_BACK}</span>
        <span class="surprise-card__back"></span>
    </div>`,
    status: 'Procurando uma surpresa…',
    pick,
    complete,
    play: playCard,
});
