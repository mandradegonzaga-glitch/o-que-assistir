// "Sortear daqui" em Quero Assistir (captação da Biblioteca, 2026-12-08, ideia do Watchlist Central):
// sorteia um dos títulos salvos, com a mesma pilha de pôsteres e a mesma página do título do
// sorteio do Início, e "Sortear outro" continua na lista. Com o filtro de tipo ligado, só desse tipo.
import { fromLibraryItem } from '../domain/mediaItem.js';
import { session } from '../state/appState.js';
import { registerActions } from '../ui/actions.js';
import { whileBusy } from '../ui/busy.js';
import { drawReveal } from '../ui/drawStack.js';
import { endReveal } from '../ui/revealStage.js';
import { isPendingRemoval, showToast } from '../ui/feedback.js';
import { drawCandidates, pickDraw, withDetails } from './discover.js';
import { openDrawn } from './sorteioHistory.js';

// Os salvos à vista: sem os que acabaram de ser tirados (o "Desfazer" ainda está na tela)
function listPool(kind) {
    return (session.user.watchlist || [])
        .filter(i => !isPendingRemoval(`watchlist_obj:${i.id}`))
        .map(fromLibraryItem)
        .filter(i => kind === 'all' || i.media_type === kind);
}

async function drawFromList(kind) {
    const sorteado = await drawReveal(async () => {
        const pool = listPool(kind);
        const item = pickDraw(pool);
        return item && { item, pool: drawCandidates(pool) };
    }, withDetails);
    if (!sorteado) {
        showToast('Nada para sortear nessa lista', 'error');
        return;
    }
    openDrawn(sorteado, { again: () => drawFromList(kind) });
    endReveal();
}

registerActions({
    click: {
        sortearDaLista: button => whileBusy(button, () => drawFromList(button.dataset.arg)),
    },
});
