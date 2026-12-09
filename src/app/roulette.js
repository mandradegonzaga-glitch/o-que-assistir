// Roleta personalizada (repasse da etapa 6): a lista da pessoa (títulos com pôster, sugestões
// enquanto se digita, "Encher com"), guardada no aparelho, na roda de src/ui/wheel.js, e o
// resultado com "Ver título" e "Girar de novo".
import { supabaseIncrementRouletteWins } from '../api/supabase.js';
import { tmdbGet } from '../api/tmdb.js';
import { saveGuestWins } from './guestLibrary.js';
import { checkAllBadges } from './badges.js';
import { grantXp, trackChallenge } from './progress.js';
import { carregarDetalhes, fecharModal } from './titleModal.js';
import { fillRoulette, isSameRouletteItem, normalizeRouletteItems, titleToRouletteItem, toRouletteItem } from '../domain/rouletteItems.js';
import { fromLibraryItem, getTmdbEndpoint } from '../domain/mediaItem.js';
import { isGuest, session, state } from '../state/appState.js';
import { createConfetti, scheduleUndoable, showToast } from '../ui/feedback.js';
import { confirmDialog } from '../ui/modals.js';
import { switchMode } from '../ui/navigation.js';
import { escapeHtml } from '../utils/escapeHtml.js';
import { storage } from '../utils/storage.js';
import { CLOSE_ICON, posterImg } from '../ui/icons.js';
import { on } from '../state/events.js';
import { registerActions } from '../ui/actions.js';
import { bindTitleSuggest } from '../ui/titleSuggest.js';
import { mountWheel, showWinner } from '../ui/wheel.js';

const ITEMS_KEY = 'roulette_items';

let wheel = null;
let winnerItem = null;

const spinning = () => wheel.isSpinning();

export function initRoulette() {
    wheel = mountWheel(document.getElementById('roulette-wheel-root'));
    state.rouletteItems = normalizeRouletteItems(storage.get(ITEMS_KEY, []));
    bindTitleSuggest(document.getElementById('roulette-input'), {
        search: searchMoviesAndSeries,
        onPick: s => addItem({ name: s.name, id: s.id, type: getTmdbEndpoint(s.type), poster: s.poster }),
    });
    renderRoleta();
}

// Filmes e séries juntos (o intermediário do TMDB só aceita a pesquisa de um tipo por vez)
async function searchMoviesAndSeries(query, signal) {
    const [movies, series] = await Promise.all(['movie', 'tv'].map(type => tmdbGet(`/search/${type}`, { query }, { signal })));
    const tag = (list, type) => (list.results || []).map(r => ({ ...r, media_type: type }));
    return { results: [...tag(movies, 'movie'), ...tag(series, 'tv')], type: 'movie' };
}

function addItem(raw) {
    const item = toRouletteItem(raw);
    if (spinning() || !item) return;
    const input = document.getElementById('roulette-input');
    input.value = '';
    if (state.rouletteItems.some(i => isSameRouletteItem(i, item))) {
        showToast('Já está na roleta');
        return;
    }
    state.rouletteItems.push(item);
    renderRoleta();
    showToast('Item adicionado');
}

// Enter ou "+ Adicionar" com o que foi digitado (sem escolher uma sugestão): vale o nome
function addRoletaItem() {
    addItem(document.getElementById('roulette-input').value);
}

// No título: põe (ou tira) da roleta sem sair dali; quem quiser vai para a roleta pelo aviso
function currentItem() {
    return state.currentMovie && titleToRouletteItem(state.currentMovie);
}

// Encher a roda sem digitar (captação de 2026-12-08, ref. spinChoice): o Quero assistir a partir do
// salvo mais novo e os últimos sorteios (que já vêm do mais novo)
const FILL_SOURCES = {
    watchlist: { from: 'do Quero assistir', titles: () => [...(session.user?.watchlist || [])].reverse().map(fromLibraryItem) },
    draws: { from: 'dos últimos sorteios', titles: () => session.sorteioHistory || [] },
};

const fillFrom = source => fillRoulette(state.rouletteItems, FILL_SOURCES[source].titles().map(t => titleToRouletteItem(t)).filter(Boolean));

function fillRouletteFrom(source) {
    if (spinning()) return;
    const added = fillFrom(source);
    if (added.length === 0) return;
    state.rouletteItems.push(...added);
    renderRoleta();
    const n = added.length;
    showToast(`${n} ${n === 1 ? 'título' : 'títulos'} ${FILL_SOURCES[source].from} na roleta`);
}

const inWheel = item => state.rouletteItems.some(i => isSameRouletteItem(i, item));

// Os salvos e os sorteios mudam em outras telas: as pílulas de encher se refazem ao chegar aqui
on('mode:changed', ({ mode }) => {
    if (mode === 'roulette') updateRouletteControls();
});

on('title:opened', () => {
    updateRouletteButton();
    hideRouletteNote();
});

function updateRouletteButton() {
    const btn = document.getElementById('btn-roleta');
    const item = currentItem();
    if (!btn || !item) return;
    const included = inWheel(item);
    btn.classList.toggle('is-on', included);
    btn.setAttribute('aria-pressed', String(included));
    document.getElementById('btn-roleta-label').textContent = included ? 'Na roleta' : 'Roleta';
}

function hideRouletteNote() {
    const note = document.getElementById('m-roulette-note');
    if (note) note.hidden = true;
}

function addCurrentToRoulette() {
    if (spinning()) return;
    const item = currentItem();
    if (!item) return;
    const note = document.getElementById('m-roulette-note');
    if (inWheel(item)) {
        state.rouletteItems = state.rouletteItems.filter(i => !isSameRouletteItem(i, item));
        note.hidden = true;
        showToast('Tirado da roleta');
    } else {
        state.rouletteItems.push(item);
        const n = state.rouletteItems.length;
        document.getElementById('m-roulette-note-text').textContent =
            `Na roleta: ${n} ${n === 1 ? 'opção' : 'opções'}${n < 2 ? '. Ponha mais uma para girar.' : '.'}`;
        note.hidden = false;
    }
    renderRoleta();
    updateRouletteButton();
}

function goToRoulette() {
    fecharModal();
    switchMode('roulette');
}

function renderRoleta() {
    document.getElementById('roulette-pool').innerHTML = state.rouletteItems.map((item, idx) => {
        const name = escapeHtml(item.name);
        const poster = item.poster ? posterImg(item.poster, { cls: 'pool-tag__poster' }) : '';
        return `<div class="pool-tag">${poster}${name} <button type="button" class="pool-tag__remove" data-action="removeRoletaItem" data-arg="${idx}" aria-label="Remover ${name} da roleta">${CLOSE_ICON}</button></div>`;
    }).join('');

    storage.set(ITEMS_KEY, state.rouletteItems);
    wheel.setItems(state.rouletteItems);
    document.getElementById('roulette-winner').hidden = true;
    updateRouletteControls();
}

function removeRoletaItem(idx) {
    if (spinning()) return;
    const item = state.rouletteItems[idx];
    scheduleUndoable({
        message: `"${item.name}" removido da roleta.`,
        apply: () => {
            const hadFocus = !!document.activeElement?.closest('#roulette-pool');
            state.rouletteItems.splice(idx, 1);
            renderRoleta();
            return hadFocus;
        },
        undo: (refocus) => {
            state.rouletteItems.splice(Math.min(idx, state.rouletteItems.length), 0, item);
            renderRoleta();
            if (refocus) document.querySelectorAll('#roulette-pool .pool-tag__remove')[idx]?.focus();
        },
        commit: () => {}, // só existe em memória
        focusAfter: () => document.querySelector('#roulette-pool .pool-tag__remove') || document.getElementById('roulette-input'),
    });
}

async function girarRoleta() {
    if (spinning()) return;
    document.getElementById('roulette-winner').hidden = true;
    const spun = wheel.spin();
    updateRouletteControls();
    const winnerIndex = await spun;
    updateRouletteControls();
    if (winnerIndex < 0) return;
    winnerItem = state.rouletteItems[winnerIndex];
    const open = winnerItem.id ? '<button type="button" class="btn-main" data-action="rouletteOpenWinner">Ver título</button>' : '';
    showWinner(document.getElementById('roulette-winner'), winnerItem,
        `${open}<button type="button" class="btn-outline" data-action="girarRoleta">Girar de novo</button>`);
    createConfetti();

    grantXp('roulette');
    trackChallenge('roulette');
    if (isGuest()) {
        session.user.rouletteWins = (session.user.rouletteWins || 0) + 1;
        saveGuestWins(session.user.rouletteWins);
    } else if (session.currentUserId) {
        const result = await supabaseIncrementRouletteWins(session.currentUserId);
        if (result.success) {
            session.user.rouletteWins = result.wins;
        }
    }

    await checkAllBadges();
}

function rouletteOpenWinner() {
    if (winnerItem?.id) carregarDetalhes(winnerItem.id, winnerItem.type);
}

async function limparRoleta() {
    if (spinning() || state.rouletteItems.length === 0) return;
    if (await confirmDialog({ title: 'Limpar roleta', message: 'Deseja limpar toda a lista da roleta?', confirmLabel: 'Limpar', danger: true })) {
        state.rouletteItems = [];
        renderRoleta();
        showToast("Lista limpa");
    }
}

function updateRouletteControls() {
    const count = state.rouletteItems.length;
    document.getElementById('btn-limpar-roleta').hidden = count === 0;
    document.getElementById('roulette-hint').hidden = count >= 2;
    const pills = [...document.querySelectorAll('#roulette-fill [data-arg]')];
    pills.forEach(pill => { pill.hidden = fillFrom(pill.dataset.arg).length === 0; });
    document.getElementById('roulette-fill').hidden = pills.every(pill => pill.hidden);
}

registerActions({
    click: {
        addCurrentToRoulette,
        goToRoulette,
        addRoletaItem,
        girarRoleta,
        limparRoleta,
        rouletteOpenWinner,
        fillRoulette: el => fillRouletteFrom(el.dataset.arg),
        removeRoletaItem: el => removeRoletaItem(Number(el.dataset.arg)),
    },
    enter: {
        addRoletaItem,
    },
});
