// Histórico de sorteios: a fileira "Seus últimos sorteios" do Início (parte D, 2026-12-05; antes
// era um botão largo que abria uma janela) e as setas da página do título, que andam por ele
import { supabaseAddToSorteioHistory, supabaseClearSorteioHistory } from '../api/supabase.js';
import { fetchRatings } from './missingRatings.js';
import { abrirModal, carregarDetalhes } from './titleModal.js';
import { fillPosterRow, initPosterRow, posterListHtml } from '../ui/posterRow.js';
import { resultItems } from './resultItems.js';
import { isAccount, session, state } from '../state/appState.js';
import { showToast } from '../ui/feedback.js';
import { confirmDialog } from '../ui/modals.js';
import { createSorteioEntry, deduplicateHistory, sameDraw, trimHistory } from '../domain/history.js';
import { on } from '../state/events.js';
import { registerActions } from '../ui/actions.js';
import { saveGuestSorteioHistory } from './guestLibrary.js';

// Lista carregada ao entrar (conta ou convidado): o mais recente fica selecionado
export function useSorteioHistory(items) {
    session.sorteioHistory = items;
    session.sorteioHistoryIndex = items.length > 0 ? 0 : -1;
}

// Saiu num sorteio (descobrir, surpresa, batalha, sessão às escuras, a própria lista): entra no
// histórico e abre, com "Sortear outro" à vista. again: como sortear o próximo (de onde este saiu)
export function openDrawn(item, { again }) {
    addToSorteioHistory(item);
    abrirModal(item, { drawAgain: again });
}

async function addToSorteioHistory(item) {
    const entry = createSorteioEntry({ ...item, media_type: item.media_type || state.type });
    session.sorteioHistory = trimHistory(deduplicateHistory(session.sorteioHistory, entry));

    session.sorteioHistoryIndex = 0;
    updateHistoryNav();
    renderDrawsRow();

    if (isAccount()) {
        await supabaseAddToSorteioHistory(session.currentUserId, item);
    } else {
        saveGuestSorteioHistory(session.sorteioHistory);
    }
}

function navigateSorteio(direction) {
    const newIndex = session.sorteioHistoryIndex + direction;
    if (newIndex >= 0 && newIndex < session.sorteioHistory.length) {
        session.sorteioHistoryIndex = newIndex;
        const item = session.sorteioHistory[session.sorteioHistoryIndex];
        carregarDetalhes(item.id, item.media_type);
        updateHistoryNav();
    }
}

// Aberto de qualquer jeito (fileira, setas, sorteio): as setas contam a partir dele
on('title:opened', ({ item }) => {
    const index = session.sorteioHistory.findIndex(entry => sameDraw(entry, item));
    if (index >= 0) session.sorteioHistoryIndex = index;
    updateHistoryNav();
});

function updateHistoryNav() {
    const container = document.getElementById('history-nav');
    if (!container) return;

    if (session.sorteioHistory.length <= 1) {
        container.style.display = 'none';
        return;
    }

    container.style.display = 'flex';
    document.getElementById('btn-history-prev').disabled = session.sorteioHistoryIndex >= session.sorteioHistory.length - 1;
    document.getElementById('btn-history-next').disabled = session.sorteioHistoryIndex <= 0;
    document.getElementById('history-indicator').innerText =
        `${session.sorteioHistory.length - session.sorteioHistoryIndex}/${session.sorteioHistory.length}`;
}

// Sorteios guardados antes de o histórico ter a nota: a fileira redesenha e, sem conta, a lista
// guardada fica completa
async function fillMissingRatings() {
    const missing = session.sorteioHistory.filter(entry => !entry.vote_average);
    if (missing.length === 0) return;
    const ratings = await fetchRatings(missing.map(entry => ({ id: entry.id, type: entry.media_type })));
    if (ratings.size === 0) return;
    session.sorteioHistory = session.sorteioHistory.map(entry => ratings.get(entry.id) ? { ...entry, vote_average: ratings.get(entry.id) } : entry);
    renderDrawsRow();
    if (!isAccount()) saveGuestSorteioHistory(session.sorteioHistory);
}

on('session:started', () => {
    renderDrawsRow();
    fillMissingRatings();
});
on('session:ended', renderDrawsRow);

const drawsRow = () => document.getElementById('draws-row');

export const initDrawsRow = () => initPosterRow(drawsRow());

function renderDrawsRow() {
    const row = drawsRow();
    row.hidden = session.sorteioHistory.length === 0;
    fillPosterRow(row, posterListHtml(resultItems(session.sorteioHistory, {})));
}

async function limparHistoricoSorteios() {
    if (!(await confirmDialog({ title: 'Limpar histórico de sorteios', message: 'Limpar todo o histórico de sorteios?', confirmLabel: 'Limpar', danger: true }))) return;

    session.sorteioHistory = [];
    session.sorteioHistoryIndex = -1;
    renderDrawsRow();

    if (isAccount()) {
        await supabaseClearSorteioHistory(session.currentUserId);
    } else {
        saveGuestSorteioHistory([]);
    }

    showToast('Histórico limpo');
}

registerActions({
    click: {
        limparHistoricoSorteios,
        navigateSorteio: el => navigateSorteio(Number(el.dataset.arg)),
    },
});
