// Biblioteca: Quero Assistir, Em Andamento, Já Assistidos e Minhas Listas (src/app/userLists.js)
import { ph } from '../ui/phosphor.js';
import { clearSeries, getAllSeriesInProgress } from './episodeStore.js';
import { addToHistory, addToWatchlist, fillLibraryRatings, inHistory, inWatchlist, removeFromHistory, removeFromWatchlist } from './libraryStore.js';
import { tmdbGet } from '../api/tmdb.js';
import { getAllSeasons } from '../api/tmdbSeries.js';
import { checkAllBadges } from './badges.js';
import { grantXp, trackChallenge } from './progress.js';
import { cardCaption, cardLabel, renderListsTab } from './userLists.js';
import { fillListRatings } from './listStore.js';
import { fetchRatings } from './missingRatings.js';
import { reactionOf } from '../domain/reactions.js';
import { seriesUpNext } from '../domain/seriesProgress.js';
import { hasNewSeason } from '../domain/filters.js';
import { premiereCountdown } from '../domain/cinemaRelease.js';
import { session, state } from '../state/appState.js';
import { isPendingRemoval, scheduleUndoable, showToast } from '../ui/feedback.js';
import { escapeHtml } from '../utils/escapeHtml.js';
import { joinMeta, pluralize } from '../utils/format.js';
import { IMG_URL } from '../config/constants.js';
import { CLOSE_ICON, TV_ICON, posterImg, reactionImg } from '../ui/icons.js';
import { MEDIA_KIND, MEDIA_TYPES, toLibraryItem } from '../domain/mediaItem.js';
import { emit, on } from '../state/events.js';
import { createWatchedEntry } from '../domain/history.js';
import { registerActions } from '../ui/actions.js';

// Só adiciona (nunca tira) e devolve quantos entraram. Usado pela lista do Match.
export async function addManyToWatchlist(titles) {
    if (!session.currentUser) return 0;
    const fresh = titles.filter(t => !inWatchlist(t.id)).map(t => toLibraryItem(t, state.type));
    let added = 0;
    for (const item of fresh) {
        if (await addToWatchlist(item)) added++;
    }
    if (added) emit('library:changed');
    return added;
}

export async function salvarHistorico(f) {
    if (!session.currentUser) return;

    if (session.user.history.find(h => h.id === f.id)) return;

    const entry = createWatchedEntry(f, f.media_type);

    if (await addToHistory(entry)) {
        showToast("Marcado como visto");
        grantXp('watched');
        trackChallenge('watched', entry);
        await checkAllBadges();
    } else {
        showToast("Erro ao salvar", "error");
    }
}

export async function toggleWatchlist(f) {
    if (!session.currentUser) return;

    if (inWatchlist(f.id)) {
        if (await removeFromWatchlist(f.id)) showToast("Removido da lista");
        else showToast("Não foi possível tirar da lista. Tente de novo.", "error");
    } else if (await addToWatchlist(toLibraryItem(f, state.type))) {
        showToast("Adicionado a Quero Assistir");
        trackChallenge('saved', f);
    } else {
        showToast("Não foi possível salvar. Tente de novo.", "error");
    }
    emit('library:changed');
}

// Cada chamada ganha um número: se outra começou enquanto esta esperava o banco, esta desiste
// (senão a resposta atrasada de uma aba antiga desenha por cima da aba atual)
let renderSeq = 0;

// Trocar de parte começa sem filtro
let kindFilter = 'all';
on('tab:changed', () => { kindFilter = 'all'; });
on('library:changed', renderLibrary);

// Guardados antes de a nota ir junto: a nota vem do TMDB ao entrar (src/app/missingRatings.js)
async function fillMissingRatings() {
    const user = session.user;
    const saved = [user.watchlist || [], user.history || [], ...(user.lists || []).map(l => l.items)].flat();
    const missing = [...new Map(saved.filter(i => !i.rating).map(i => [i.id, { id: i.id, type: i.type }])).values()];
    if (missing.length === 0) return;
    const ratings = await fetchRatings(missing);
    if (ratings.size === 0 || session.user !== user) return; // saiu ou trocou de conta enquanto buscava
    fillLibraryRatings(ratings);
    fillListRatings(ratings);
    emit('library:changed');
}
on('session:started', fillMissingRatings);
on('tab:changed', renderLibrary);

// Um filtro por tipo do app (sem tipo guardado: filme, como nos salvos mais antigos)
const KINDS = MEDIA_TYPES.map(kind => ({ kind, name: MEDIA_KIND[kind].many, match: i => (i.type || 'movie') === kind }));

async function renderLibrary() {
    if (!session.currentUser) return;
    const seq = ++renderSeq;

    const div = document.getElementById('library-content');

    if (state.tab === 'listas') {
        renderListsTab(div);
        return;
    }

    if (state.tab === 'andando') {
        await renderAndando(div, () => seq !== renderSeq);
        return;
    }

    let list = state.tab === 'watchlist' ? session.user.watchlist || [] : session.user.history || [];
    const listKey = state.tab === 'watchlist' ? 'watchlist_obj' : 'vistos_obj';
    list = list.filter(i => !isPendingRemoval(`${listKey}:${i.id}`));

    if (list.length === 0) {
        const isWatchlist = state.tab === 'watchlist';
        const starIcon = ph('bookmark-simple', { weight: 'duotone' });
        const checkIcon = ph('check-circle', { weight: 'duotone' });
        const tvIcon = ph('eye', { weight: 'regular' });
        const bookmarkBtn = ph('bookmark-simple', { weight: 'regular' });
        div.innerHTML = `
            <div class="empty-state grid-full">
                <div class="empty-state-icon">${isWatchlist ? starIcon : checkIcon}</div>
                <h3 class="empty-state-title">${isWatchlist ? 'Sua lista está vazia' : 'Nenhum item assistido ainda'}</h3>
                <p class="empty-state-desc">${isWatchlist ? 'Comece adicionando filmes e séries que deseja assistir' : 'Marque filmes como assistidos para construir seu histórico'}</p>
                <button class="empty-state-cta" data-action="switchTabAndTop" data-arg="${isWatchlist ? 'vistos' : 'watchlist'}">
                    ${isWatchlist ? tvIcon : bookmarkBtn} ${isWatchlist ? 'Ver Assistidos' : 'Ver Lista'}
                </button>
            </div>
        `;
        return;
    }

    const key = state.tab === 'watchlist' ? 'watchlist_obj' : 'vistos_obj';
    const groups = KINDS.map(k => ({ ...k, items: list.filter(k.match) })).filter(g => g.items.length);
    const shown = groups.filter(g => kindFilter === 'all' || g.kind === kindFilter);
    const visible = shown.length ? shown : groups;
    div.innerHTML = libraryToolbar(groups, visible) + visible
        .map(g => libraryGroup(g.name, g.items, g.kind, key)).join('');
}

const SHUFFLE_ICON = ph('shuffle', { weight: 'bold', cls: 'icon icon-16' });

// Filtro por tipo (só quando há mais de um tipo na lista) e "Sortear daqui" (Quero Assistir, com dois
// títulos ou mais à vista; src/app/listDraw.js). Remover é pelo x de cada pôster, como em Minhas Listas
function libraryToolbar(groups, visible) {
    const canDraw = state.tab === 'watchlist' && visible.reduce((n, g) => n + g.items.length, 0) >= 2;
    const draw = canDraw
        ? `<button type="button" class="library-draw" data-action="sortearDaLista" data-arg="${kindFilter}">${SHUFFLE_ICON}Sortear daqui</button>`
        : '';
    const pills = groups.length > 1
        ? [{ kind: 'all', name: 'Todos', items: groups.flatMap(g => g.items) }, ...groups].map(g =>
            `<button type="button" class="library-filter__pill" data-action="filtrarBiblioteca" data-arg="${g.kind}" aria-pressed="${kindFilter === g.kind}">${g.name} <span class="library-filter__count">${g.items.length}</span></button>`).join('')
        : '';
    if (!pills && !draw) return '';
    return `<div class="library-toolbar grid-full">
        <div class="library-filter" role="group" aria-label="Mostrar">${pills}</div>
        ${draw}
    </div>`;
}

function libraryGroup(title, items, media, key) {
    if (items.length === 0) return '';
    const cards = items.map(f => {
        const reaction = key === 'vistos_obj' ? reactionOf(f.reaction) : null;
        // Quanto falta para estrear (captação de 2026-12-08, Binge): o selo "Estreia" dos pôsteres do Início
        const countdown = key === 'watchlist_obj' ? premiereCountdown(f.release) : null;
        const name = escapeHtml([cardLabel(f), countdown && `estreia ${countdown.toLowerCase()}`, reaction?.label].filter(Boolean).join(', '));
        const premiere = countdown ? `<span class="poster-badges" aria-hidden="true"><span class="poster-badge poster-badge--premiere">${countdown}</span></span>` : '';
        const badge = reaction ? reactionImg(reaction.id, { cls: 'title-reaction', size: 30 }) : '';
        return `<div class="library-item"><button type="button" class="library-item__open" data-action="carregarDetalhes" data-id="${f.id}" data-media="${media}" aria-label="${name}"><span class="library-item__poster">${posterImg(f.poster)}${premiere}</span>${badge}${cardCaption(f)}</button><button type="button" class="remove-btn" data-action="removeLibItem" data-key="${key}" data-id="${f.id}" aria-label="Remover ${escapeHtml(f.title || 'título')}">${CLOSE_ICON}</button></div>`;
    });
    return `<div class="library-group-title">${joinMeta([title, String(items.length)])}</div>${cards.join('')}`;
}

// Séries com episódios marcados e ainda sem terminar, com o próximo episódio, o progresso e se
// estreou temporada nova (selo "Nova temporada", captação de 2026-12-08).
// Usado por "Em Andamento" (Biblioteca) e por "Continue assistindo" (Início).
// started: quantas tinham episódios marcados (antes de tirar as terminadas); null se o banco falhou.
export async function loadSeriesInProgress() {
    const result = await getAllSeriesInProgress();
    if (!result.success) return { started: null, series: [] };
    // Série marcada como vista sai de Em Andamento, mesmo sem todos os episódios marcados
    const seen = new Set((session.user.history || []).map(h => h.id));
    const pending = result.series.filter(s => !seen.has(s.id));
    // Tirada de Em Andamento com o "Desfazer" ainda na tela: já não aparece (aqui, no Início e nos cartões)
    const shown = pending.filter(s => !isPendingRemoval(`andando:${s.id}`));
    const series = await Promise.all(shown.map(async s => {
        try {
            const info = await tmdbGet(`/tv/${s.id}`, {}, { ttl: 3_600_000 });
            const allSeasons = await getAllSeasons(s.id, info.number_of_seasons || 0);
            const upNext = seriesUpNext(s.watchedKeys, allSeasons, s.id);
            return upNext && { ...s, ...upNext, newSeason: hasNewSeason(info) }; // concluída: não aparece
        } catch { return null; }
    }));
    return { started: pending.length, series: series.filter(Boolean) };
}

// Etiqueta das séries que seguem com temporada nova (Em Andamento e Continue assistindo, no Início)
export const NEW_SEASON_TAG = '<span class="new-season-tag" aria-hidden="true">Nova temporada</span>';

async function renderAndando(div, isStale = () => false) {
    div.innerHTML = '<div class="library-note">Carregando...</div>';

    const { started, series } = await loadSeriesInProgress();
    if (isStale()) return;
    if (!started) {
        const playIcon = ph('play-circle', { weight: 'duotone' });
        div.innerHTML = `
            <div class="empty-state grid-full">
                <div class="empty-state-icon">${playIcon}</div>
                <h3 class="empty-state-title">Nenhuma série em andamento</h3>
                <p class="empty-state-desc">Marque episódios como assistidos no modal de uma série para acompanhar seu progresso.</p>
            </div>`;
        return;
    }

    const cards = series.map(({ nextLabel, percent, remaining, newSeason, ...s }) => {
            const poster = s.poster ? `${IMG_URL}${s.poster}` : null;
            const remainingLabel = `${remaining} ep. ${pluralize(remaining, 'restante', 'restantes')}`;

            return `
                <article class="up-next-card grid-full"
                   >
                    ${poster
                        ? `<img class="up-next-card__poster" src="${poster}" alt="" width="48" height="72" loading="lazy">`
                        : `<div class="up-next-card__poster-placeholder">${TV_ICON}</div>`
                    }
                    <div class="up-next-card__info">
                        ${newSeason ? NEW_SEASON_TAG : ''}
                        <button type="button" class="up-next-card__title" data-action="carregarDetalhes" data-id="${s.id}" data-media="${s.type || 'tv'}" aria-label="Continuar ${escapeHtml(s.title)}, próximo ${nextLabel}${newSeason ? ', nova temporada' : ''}">${escapeHtml(s.title)}</button>
                        <div class="up-next-card__episode">${joinMeta([`Próximo: ${nextLabel}`, remainingLabel])}</div>
                        <div class="up-next-card__progress-wrap">
                            <div class="up-next-card__progress-bar" style="width:${percent}%"></div>
                        </div>
                    </div>
                    <button type="button" class="up-next-card__action" data-action="abrirEpisodios" data-id="${s.id}" data-media="${s.type || 'tv'}" aria-label="Episódios de ${escapeHtml(s.title)}">
                        Episódios
                    </button>
                    <button type="button" class="remove-btn" data-action="removeLibItem" data-key="andando" data-id="${s.id}" aria-label="Tirar ${escapeHtml(s.title)} de Em Andamento">${CLOSE_ICON}</button>
                </article>`;
    });

    if (cards.length === 0) {
        div.innerHTML = '<div class="library-note">Todas as séries foram concluídas</div>';
        return;
    }
    div.innerHTML = cards.join('');
}

// "Já visto" na tela: no histórico e sem uma remoção esperando o "Desfazer" (título e reações perguntam aqui)
export const isRemovingWatched = id => isPendingRemoval(`vistos_obj:${id}`);
export const isWatched = id => inHistory(id) && !isRemovingWatched(id);

// O que cada parte diz e grava ao tirar um título. Em Andamento tira a série apagando os episódios
// marcados (é deles que a parte sai); os outros, só da lista. Devolvem true se gravou.
const REMOVAL = {
    watchlist_obj: { message: 'Removido de Quero Assistir.', commit: id => removeFromWatchlist(id) },
    vistos_obj: { message: 'Removido de Já Assistidos.', commit: id => removeFromHistory(id, { clearEpisodes: true }) },
    andando: { message: 'Removida de Em Andamento.', commit: async id => (await clearSeries(id)).success },
};

// Tira de uma parte da Biblioteca com "Desfazer" (pela Biblioteca ou pelo "Já visto" do título)
export function removeFromLibrary(key, id, card = null) {
    if (!session.currentUser) return;
    scheduleUndoable({
        message: REMOVAL[key].message,
        hide: `${key}:${id}`,
        apply: () => {
            const hadFocus = !!card?.contains(document.activeElement);
            if (card) card.hidden = true;
            emit('library:changed'); // redesenha sem o item: atualiza a contagem "Filmes · n"
            return hadFocus;
        },
        undo: async (refocus) => {
            await emit('library:changed');
            if (refocus) document.querySelector(`#library-content [data-action="carregarDetalhes"][data-id="${id}"]`)?.focus();
        },
        commit: () => commitRemoval(key, id),
        focusAfter: () => document.querySelector('#library-content :is(.library-item, .up-next-card):not([hidden]) [data-action="carregarDetalhes"]') || document.querySelector('[role="tab"][aria-controls="library-content"][aria-selected="true"]'),
    });
}

async function commitRemoval(key, id) {
    if (!(await REMOVAL[key].commit(id))) {
        showToast('Não foi possível remover. O título continua na lista.', 'error');
        return;
    }
    if (key === 'andando') emit('library:changed'); // a série some também do Início e dos cartões
}

registerActions({
    click: {
        removeLibItem: el => removeFromLibrary(el.dataset.key, Number(el.dataset.id), el.closest('.library-item, .up-next-card')),
        filtrarBiblioteca: el => { kindFilter = el.dataset.arg; renderLibrary(); },
    },
});
