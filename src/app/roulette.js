// Roleta personalizada (repasse da etapa 6): títulos com pôster (sugestões enquanto se digita),
// roda em tons de grafite com a vencedora acesa na cor do tipo (captação de 2026-12-08),
// nomes em arco sempre de pé (texto em arco do clleancode), aro de luzes que piscam enquanto gira
// (ref.: "Spin the Wheel", ScreensLab), o botão de girar no centro da roda e o resultado com o
// pôster, "Ver título" e "Girar de novo".
import { supabaseIncrementRouletteWins } from '../api/supabase.js';
import { tmdbGet } from '../api/tmdb.js';
import { saveGuestWins } from './guestLibrary.js';
import { checkAllBadges } from './badges.js';
import { grantXp, trackChallenge } from './progress.js';
import { carregarDetalhes, fecharModal } from './titleModal.js';
import { arcLetters } from '../domain/arcText.js';
import { computeSpinRotation, sliceTone } from '../domain/roulette.js';
import { fillRoulette, isSameRouletteItem, normalizeRouletteItems, toRouletteItem } from '../domain/rouletteItems.js';
import { fromLibraryItem, getTitle, getTmdbEndpoint } from '../domain/mediaItem.js';
import { isGuest, session, state } from '../state/appState.js';
import { createConfetti, scheduleUndoable, showToast } from '../ui/feedback.js';
import { confirmDialog } from '../ui/modals.js';
import { switchMode } from '../ui/navigation.js';
import { escapeHtml } from '../utils/escapeHtml.js';
import { storage } from '../utils/storage.js';
import { CLOSE_ICON, WHEEL_ICON, posterImg } from '../ui/icons.js';
import { themeColor } from '../ui/themeColor.js';
import { on } from '../state/events.js';
import { registerActions } from '../ui/actions.js';
import { afterAnimations, prefersReducedMotion } from '../ui/motion.js';
import { bindTitleSuggest } from '../ui/titleSuggest.js';
import { lettersHtml } from '../ui/letterReveal.js';

// "Reduzir movimento" no sistema: o CSS zera a transição (a roda vai direto ao vencedor);
// uma pausa curta ainda dá tempo de ver onde parou antes do resultado
const REDUCED_PAUSE_MS = 800;
const ITEMS_KEY = 'roulette_items';
const WHEEL_PX = 320;
const LABEL_RADIUS = 118;
const LABEL_FONT = "800 15px 'Big Shoulders Display', sans-serif";
const LABEL_ROOM = 0.86; // parte da fatia que o nome pode ocupar
// Fatias em tons de grafite (captação de 2026-12-08, ref. "Spin the Wheel", Chamberlain Adaeze):
// a cor do tipo fica só para a vencedora, que acende quando a roda para
const TONES = ['--bg-elevated', '--bg-secondary', '--bg-card'];
const DIM_ALPHA = 0.55; // quanto as perdedoras escurecem
const SPIN_LABEL = 'Girar';

let spinning = false;
let winnerItem = null;
let drawn = { turnDeg: 0, litIndex: -1 }; // como a roda está desenhada, para refazer na cor de outro tipo

const wrapper = () => document.querySelector('.roulette-wheel-wrapper');
const spinButton = () => document.getElementById('btn-girar');

export function initRoulette() {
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
    if (spinning || !item) return;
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
    return state.currentMovie && fromTitle(state.currentMovie);
}

// Título no formato do TMDB (aberto, salvo ou sorteado) → opção da roda, com pôster e "Ver título"
function fromTitle(title) {
    return toRouletteItem({ name: getTitle(title), id: title.id, type: getTmdbEndpoint(title.media_type), poster: title.poster_path });
}

// Encher a roda sem digitar (captação de 2026-12-08, ref. spinChoice): o Quero assistir a partir do
// salvo mais novo e os últimos sorteios (que já vêm do mais novo)
const FILL_SOURCES = {
    watchlist: { from: 'do Quero assistir', titles: () => [...(session.user?.watchlist || [])].reverse().map(fromLibraryItem) },
    draws: { from: 'dos últimos sorteios', titles: () => session.sorteioHistory || [] },
};

const fillFrom = source => fillRoulette(state.rouletteItems, FILL_SOURCES[source].titles().map(fromTitle).filter(Boolean));

function fillRouletteFrom(source) {
    if (spinning) return;
    const added = fillFrom(source);
    if (added.length === 0) return;
    state.rouletteItems.push(...added);
    renderRoleta();
    const n = added.length;
    showToast(`${n} ${n === 1 ? 'título' : 'títulos'} ${FILL_SOURCES[source].from} na roleta`);
}

const inWheel = item => state.rouletteItems.some(i => isSameRouletteItem(i, item));

on('type:changed', () => desenharRoleta(drawn.turnDeg, drawn.litIndex));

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
    if (spinning) return;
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
    resetWheel();
    document.getElementById('roulette-winner').hidden = true;
    setCenter(SPIN_LABEL);
    updateRouletteControls();
}

function removeRoletaItem(idx) {
    if (spinning) return;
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

// O nome cabe na fatia: corta com reticências quando passa
function fitLabel(ctx, name, maxWidth) {
    if (ctx.measureText(name).width <= maxWidth) return name;
    let text = name;
    while (text.length > 1 && ctx.measureText(`${text}…`).width > maxWidth) text = text.slice(0, -1);
    return `${text.trimEnd()}…`;
}

// Desenha a roda para quem a vê girada `turnDeg` graus: os nomes ficam de pé na tela (em cima e
// embaixo), e não só com a roda parada no começo. Depois de girar, a roda é redesenhada na posição
// em que parou, para o nome do vencedor ficar de pé sob o ponteiro, e ganha por cima uma camada com
// a fatia vencedora acesa (`litIndex`), que aparece aos poucos pelo CSS.
function desenharRoleta(turnDeg = 0, litIndex = -1) {
    drawn = { turnDeg, litIndex };
    const wheel = document.getElementById('roulette-wheel');
    wheel.innerHTML = '';
    if (state.rouletteItems.length === 0) return;
    wheel.appendChild(wheelCanvas(turnDeg, -1));
    if (litIndex >= 0) {
        const lit = wheelCanvas(turnDeg, litIndex);
        lit.classList.add('is-lit');
        wheel.appendChild(lit);
    }
}

function wheelCanvas(turnDeg, litIndex) {
    const items = state.rouletteItems;
    const canvas = document.createElement('canvas');
    const scale = window.devicePixelRatio || 1; // nítido em telas de alta densidade
    canvas.width = WHEEL_PX * scale;
    canvas.height = WHEEL_PX * scale;

    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);
    const c = WHEEL_PX / 2;
    const turn = (turnDeg * Math.PI) / 180;
    const sliceAngle = (2 * Math.PI) / items.length;
    ctx.font = LABEL_FONT;

    items.forEach((item, i) => {
        const isLit = i === litIndex;
        const isDim = litIndex >= 0 && !isLit;
        const startAngle = i * sliceAngle - Math.PI / 2;
        ctx.beginPath();
        ctx.arc(c, c, c, startAngle, startAngle + sliceAngle);
        ctx.lineTo(c, c);
        ctx.fillStyle = themeColor(isLit ? '--accent-primary' : TONES[sliceTone(i, items.length)]);
        ctx.fill();
        if (isDim) {
            ctx.globalAlpha = DIM_ALPHA;
            ctx.fillStyle = themeColor('--bg-deep');
            ctx.fill();
            ctx.globalAlpha = 1;
        }
        ctx.strokeStyle = themeColor('--bg-primary');
        ctx.lineWidth = 3;
        ctx.stroke();

        const label = fitLabel(ctx, item.name, Math.min(sliceAngle * LABEL_ROOM, Math.PI * 0.9) * LABEL_RADIUS);
        const chars = [...label];
        const letters = arcLetters(chars.map(ch => ctx.measureText(ch).width), {
            centerAngle: startAngle + sliceAngle / 2 + turn, radius: LABEL_RADIUS,
        });
        ctx.fillStyle = themeColor(isLit ? '--accent-on' : isDim ? '--text-muted' : '--text-primary');
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        letters.forEach(({ angle, rotation }, k) => {
            const a = angle - turn; // de volta para o canvas, que gira junto com a roda
            ctx.save();
            ctx.translate(c + Math.cos(a) * LABEL_RADIUS, c + Math.sin(a) * LABEL_RADIUS);
            ctx.rotate(rotation - turn);
            ctx.fillText(chars[k], 0, 0);
            ctx.restore();
        });
    });
    return canvas;
}

function setCenter(content) {
    document.getElementById('roulette-result').innerHTML = content;
}

async function girarRoleta() {
    if (spinning || state.rouletteItems.length < 2) return;

    const wheel = document.getElementById('roulette-wheel');
    const items = state.rouletteItems;
    const winnerIndex = Math.floor(Math.random() * items.length);
    winnerItem = items[winnerIndex];
    document.getElementById('roulette-winner').hidden = true;

    spinning = true;
    updateRouletteControls();
    resetWheel(); // a roda ficou parada no vencedor anterior
    wrapper().classList.add('is-spinning');
    setCenter(WHEEL_ICON);

    const reduce = prefersReducedMotion();
    const rotation = computeSpinRotation(winnerIndex, items.length, reduce ? 1 : 5 + Math.random() * 3);
    wheel.style.transform = `rotate(${rotation}deg)`;
    // O giro dura o que a transição do CSS disser
    await (reduce ? new Promise(resolve => setTimeout(resolve, REDUCED_PAUSE_MS)) : afterAnimations(wheel));

    wrapper().classList.remove('is-spinning');
    desenharRoleta(rotation, winnerIndex);
    setCenter(SPIN_LABEL);
    showWinner(winnerItem);
    spinning = false;
    updateRouletteControls();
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

// Resultado: o pôster (quando o título veio de uma sugestão), o nome em letras que surgem uma a uma
// (clleancode), "Ver título" (quando dá para abrir) e "Girar de novo"
function showWinner(item) {
    const box = document.getElementById('roulette-winner');
    const open = item.id ? '<button type="button" class="btn-main" data-action="rouletteOpenWinner">Ver título</button>' : '';
    box.innerHTML = `
        ${item.poster ? posterImg(item.poster, { cls: 'roulette-winner__poster', lazy: false }) : ''}
        <p class="roulette-winner__label">Hoje é dia de</p>
        <p class="roulette-winner__name">${lettersHtml(item.name)}</p>
        <div class="roulette-winner__actions">${open}<button type="button" class="btn-outline" data-action="girarRoleta">Girar de novo</button></div>`;
    box.hidden = false;
    box.lastElementChild.scrollIntoView({ block: 'nearest', behavior: prefersReducedMotion() ? 'instant' : 'smooth' });
}

function rouletteOpenWinner() {
    if (winnerItem?.id) carregarDetalhes(winnerItem.id, winnerItem.type);
}

async function limparRoleta() {
    if (spinning || state.rouletteItems.length === 0) return;
    if (await confirmDialog({ title: 'Limpar roleta', message: 'Deseja limpar toda a lista da roleta?', confirmLabel: 'Limpar', danger: true })) {
        state.rouletteItems = [];
        renderRoleta();
        showToast("Lista limpa");
    }
}

// Volta ao início sem animar; o reflow aplica o giro antes de reativar a transição
function resetWheel() {
    const wheel = document.getElementById('roulette-wheel');
    wheel.style.transition = 'none';
    wheel.style.transform = 'rotate(0deg)';
    void wheel.offsetWidth;
    wheel.style.transition = '';
    desenharRoleta(0);
}

function updateRouletteControls() {
    const count = state.rouletteItems.length;
    spinButton().disabled = spinning || count < 2;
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
