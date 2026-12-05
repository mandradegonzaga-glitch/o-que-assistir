// Verso do ingresso da marca: o bilhete grande, o letreiro e o canhoto. É o cartão que aparece antes
// dos pôsteres chegarem, na abertura (app/splash.js) e no sorteio (drawStack.js).
import { ticketIcon } from './icons.js';

export const TICKET_BACK = `
  <span class="ticket-back" aria-hidden="true">
    ${ticketIcon('ticket-back__logo')}
    <span class="ticket-back__brand">O que<br>assistir?</span>
    <span class="ticket-back__stub">Sessão de hoje</span>
  </span>`;
