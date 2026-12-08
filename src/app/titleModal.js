// Modal de detalhes do título
import { isAbortError, latestSignal, titleDetails, tmdbGet } from '../api/tmdb.js';
import { ph } from '../ui/phosphor.js';
import { markWholeSeries, setSeenButton } from './episodes.js';
import { isWatched, removeFromLibrary, salvarHistorico, toggleWatchlist } from './library.js';
import { session, state } from '../state/appState.js';
import { showToast } from '../ui/feedback.js';
import { escapeHtml } from '../utils/escapeHtml.js';
import { titleFacts, titleSize } from '../domain/titleFacts.js';
import { brCertification, cinemaLabel, cinemaStatus } from '../domain/cinemaRelease.js';
import { watchProviders } from '../domain/providers.js';
import { rankTrailers } from '../domain/trailers.js';
import { firstAvailableVideo } from '../api/youtube.js';
import { localDay } from '../utils/date.js';
import { IMG_URL } from '../config/constants.js';
import { SHOWCASES, getTitle, getTmdbEndpoint, isSeriesType, tmdbImage } from '../domain/mediaItem.js';
import { emit, on } from '../state/events.js';
import { closeModal, isModalOpen, onModalClose, openModal } from '../ui/modals.js';
import { posterImg } from '../ui/icons.js';
import { castMembers, crewLine, initials } from '../domain/credits.js';
import { joinMeta } from '../utils/format.js';
import { registerActions } from '../ui/actions.js';
import { afterAnimations, prefersReducedMotion } from '../ui/motion.js';
import { bindDisc, resetDisc } from '../ui/discCarousel.js';
import { flyToLibrary } from '../ui/saveFlight.js';
import { whileBusy } from '../ui/busy.js';
import { inWatchlist } from './libraryStore.js';

// ================================================
// EPISÓDIOS — abre modal de tracking (T001-009)
// ================================================


async function abrirEpisodios(seriesId, mediaType) {
    await carregarDetalhes(seriesId, mediaType); // já com a seção de episódios carregada
    await afterAnimations(document.getElementById('modal-resultado')); // a janela parou de entrar
    const section = document.getElementById('episodes-section');
    if (section && !section.hidden) section.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// MODAL

export async function carregarDetalhes(id, type) {
    const endpoint = getTmdbEndpoint(type);
    try {
        // Dois cliques seguidos: vale o último, mesmo que a resposta do primeiro chegue depois
        const data = await titleDetails(type, id, { signal: latestSignal('details') });
        // cópia: a resposta fica no cache. Dorama, anime e novela continuam o que são (vão para o grupo certo em "Já assistidos")
        const f = { ...data, media_type: type in SHOWCASES ? type : endpoint };
        await abrirModal(f);
    } catch(e) {
        if (isAbortError(e)) return;
        console.error('Erro ao carregar título:', e);
        showToast('Não foi possível abrir este título. Verifique a conexão e tente de novo.', 'error');
    }
}

// Substitui o conteúdo de uma seção do modal por um aviso (evita mostrar dados do título anterior)

function showSectionError(containerId, message) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const note = document.createElement('span');
    note.className = 'section-error';
    note.textContent = message;
    container.replaceChildren(note);
}

// Carregando: blocos no formato do que vai chegar (o texto fica para o leitor de tela)
const SKELETON = { 'cast-list': 'cast', 'm-providers': 'provider', 'm-similar': 'poster' };
function showSectionLoading(containerId, message) {
    const note = document.createElement('span');
    note.className = 'section-loading sr-only';
    note.textContent = message;
    const shape = SKELETON[containerId];
    const blocks = Array.from({ length: shape === 'provider' ? 3 : 4 }, () => {
        const b = document.createElement('span');
        b.className = `skeleton skeleton--${shape}`;
        b.setAttribute('aria-hidden', 'true');
        return b;
    });
    document.getElementById(containerId).replaceChildren(note, ...blocks);
}

async function loadImdbLink(f, type, signal) {
    const linkImdb = document.getElementById('link-imdb');
    try {
        let imdbId = f.imdb_id;
        if (!imdbId) {
            imdbId = (await tmdbGet(`/${type}/${f.id}/external_ids`, { language: null }, { signal })).imdb_id;
        }
        if (imdbId && !signal.aborted) {
            linkImdb.href = `https://www.imdb.com/title/${encodeURIComponent(imdbId)}/`;
            linkImdb.hidden = false;
        }
    } catch (e) {
        if (!isAbortError(e)) console.error('Erro ao buscar IMDb ID:', e);
    }
}

// Linha única de informações: aparece na hora com o que o título já traz; a duração
// (ou as temporadas) chega depois, com os detalhes do TMDB
const STAR = ph('star', { weight: 'fill', cls: 'icon icon-14' });
function renderFacts(f, type, details = {}) {
    const isTv = type === 'tv';
    const facts = titleFacts({
        rating: f.vote_average,
        date: f.release_date || f.first_air_date,
        runtime: details.runtime,
        seasons: isTv ? details.number_of_seasons : undefined,
        genres: f.genre_ids?.length ? f.genre_ids : (details.genres || f.genres),
        certification: brCertification(details.release_dates), // só filme traz release_dates (titleDetails)
    });
    // Nota, ano e duração numa linha; classificação e gêneros em pílulas na linha de baixo
    // (assim nenhum "•" fica sobrando ao quebrar)
    const main = facts.filter(fact => ['rating', 'year', 'length'].includes(fact.kind)).map(fact => fact.kind === 'rating'
        ? `<span class="rating"><span class="sr-only">Nota </span>${STAR}${escapeHtml(fact.text)}</span>`
        : `<span>${escapeHtml(fact.text)}</span>`).join('<span class="modal-info__dot" aria-hidden="true">•</span>');
    const tags = facts.flatMap(fact => {
        if (fact.kind === 'certification') return [`<span class="title-tag title-tag--rating"><span class="sr-only">${escapeHtml(fact.label)}</span><span aria-hidden="true">${escapeHtml(fact.text)}</span></span>`];
        if (fact.kind === 'genres') return fact.items.map(name => `<span class="title-tag">${escapeHtml(name)}</span>`);
        return [];
    });
    document.getElementById('m-facts').innerHTML = main + (tags.length ? `<span class="modal-info__tags">${tags.join('')}</span>` : '');
}

// Frase de efeito do TMDB ("tagline"), em cima da sinopse; muitos títulos não têm
function renderTagline(details = {}) {
    const el = document.getElementById('m-tagline');
    el.textContent = (details.tagline || '').trim();
    el.hidden = !el.textContent;
}

async function loadFacts(f, type, signal, detailsPromise) {
    try {
        const details = await detailsPromise;
        if (signal.aborted || state.currentMovie?.id !== f.id) return;
        renderFacts(f, type, details);
        renderTagline(details);
    } catch (e) {
        if (!isAbortError(e)) console.error('Erro ao carregar detalhes:', e);
    }
}

// "Parecidos": recomendações do TMDB; sem nenhuma, a aba e a seção somem
async function loadSimilar(f, type, mediaType, signal) {
    const section = document.getElementById('sec-parecidos');
    const tab = document.getElementById('tab-parecidos');
    section.hidden = false;
    tab.hidden = false;
    showSectionLoading('m-similar', 'Carregando parecidos…');
    try {
        const data = await tmdbGet(`/${type}/${f.id}/recommendations`, {}, { signal });
        if (signal.aborted || state.currentMovie?.id !== f.id) return;
        const items = (data.results || []).filter(i => i.poster_path).slice(0, 10);
        section.hidden = tab.hidden = items.length === 0;
        document.getElementById('m-similar').innerHTML = items.map(i => {
            const name = getTitle(i);
            return `<button type="button" class="similar-item" data-action="carregarDetalhes" data-id="${i.id}" data-media="${mediaType}" aria-label="${escapeHtml(name)}">
                ${posterImg(i.poster_path)}
                <span class="similar-item__name" aria-hidden="true">${escapeHtml(name)}</span></button>`;
        }).join('');
        // "Parecidos" em disco: o do meio em destaque, os vizinhos menores (src/ui/discCarousel.js)
        const list = document.getElementById('m-similar');
        bindDisc(list);
        resetDisc(list);
    } catch (e) {
        if (isAbortError(e)) return;
        section.hidden = tab.hidden = true;
    }
}

// Abas da página do título: levam até a parte e marcam a que está na tela
const scroller = () => document.getElementById('modal-resultado');
// Depois de tocar numa aba, ela fica marcada até a rolagem parar (a marcação automática não a desfaz no caminho)
let tabLockUntil = 0;
function goTitleSection(id) {
    const target = document.getElementById(id);
    if (!target || target.hidden) return;
    const nav = document.querySelector('.title-tabs');
    const top = target.getBoundingClientRect().top - scroller().getBoundingClientRect().top + scroller().scrollTop - (nav?.offsetHeight || 0) - 8;
    const reduce = prefersReducedMotion();
    scroller().scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' });
    tabLockUntil = performance.now() + 1000;
    setActiveTab(id);
    target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
}

function setActiveTab(id) {
    document.querySelectorAll('.title-tab').forEach(tab => {
        const on = tab.dataset.arg === id;
        tab.classList.toggle('is-active', on);
        if (on) tab.setAttribute('aria-current', 'true'); else tab.removeAttribute('aria-current');
    });
}

let tabsReady = false;
function initTitleTabs() {
    if (tabsReady) return;
    tabsReady = true;
    // Episódios: a aba aparece junto com a seção (só séries e doramas)
    const episodes = document.getElementById('episodes-section');
    const sync = () => { document.getElementById('tab-episodios').hidden = episodes.hidden; };
    new MutationObserver(sync).observe(episodes, { attributes: true, attributeFilter: ['hidden'] });
    sync();
    // Marca a aba da parte que está no alto da tela enquanto a pessoa rola
    let ticking = false;
    scroller().addEventListener('scroll', () => {
        if (ticking) return;
        if (performance.now() < tabLockUntil) { tabLockUntil = performance.now() + 150; return; }
        ticking = true;
        requestAnimationFrame(() => {
            ticking = false;
            const line = scroller().getBoundingClientRect().top + (document.querySelector('.title-tabs')?.offsetHeight || 0) + 24;
            let current = 'sec-sobre';
            document.querySelectorAll('.title-tab').forEach(tab => {
                const sec = document.getElementById(tab.dataset.arg);
                if (sec && !sec.hidden && !tab.hidden && sec.getBoundingClientRect().top <= line) current = tab.dataset.arg;
            });
            setActiveTab(current);
        });
    }, { passive: true });
}

// Cada seção carrega por conta própria: o modal já está aberto e uma falha não afeta as outras
// Elenco com o personagem ("Ryan Gosling / Ryland Grace"); sem foto, as iniciais.
// Embaixo, "Direção · Roteiro" (filme) ou "Criação" (série, que vem nos detalhes)
async function loadCast(f, type, signal, detailsPromise) {
    const crewEl = document.getElementById('m-crew');
    crewEl.hidden = true;
    try {
        const cData = await tmdbGet(`/${type}/${f.id}/credits`, {}, { signal });
        if (signal.aborted) return; // resposta do cache não passa pelo abort
        const castList = document.getElementById('cast-list');
        castList.innerHTML = castMembers(cData).map(person => `
            <div class="cast-item">
                ${person.photo
                    ? `<img src="${tmdbImage(person.photo, 'w185')}" class="cast-photo" alt="" width="60" height="60" loading="lazy">`
                    : `<span class="cast-photo cast-photo--initials" aria-hidden="true">${escapeHtml(initials(person.name))}</span>`}
                <span class="cast-item__name">${escapeHtml(person.name)}</span>
                ${person.character ? `<span class="cast-item__role">${escapeHtml(person.character)}</span>` : ''}
            </div>`).join('');
        // Elenco também em disco, como o "Parecidos" (pedido do usuário)
        bindDisc(castList);
        resetDisc(castList);
        const details = await detailsPromise.catch(() => ({}));
        if (signal.aborted) return;
        const lines = crewLine(cData, details);
        crewEl.innerHTML = lines.map(line =>
            `<span class="cast-crew__line"><span class="cast-crew__label">${line.label}</span> ${escapeHtml(joinMeta(line.names))}</span>`).join('');
        crewEl.hidden = lines.length === 0;
    } catch(e) {
        if (isAbortError(e)) return;
        console.error('Erro ao carregar elenco:', e);
        showSectionError('cast-list', 'Não foi possível carregar o elenco.');
    }
}

async function loadTrailer(f, type, signal) {
    try {
        // Dublado/legendado primeiro; o em inglês entra quando nenhum em português existe mais
        let key = null;
        for (const params of [{}, { language: 'en-US' }]) {
            const vData = await tmdbGet(`/${type}/${f.id}/videos`, params, { signal });
            if (signal.aborted) return;
            key = await firstAvailableVideo(rankTrailers(vData.results));
            if (signal.aborted) return;
            if (key) break;
        }
        const vidArea = document.getElementById('video-area');
        if(key) {
            vidArea.style.display = 'block';
            document.getElementById('trailer-frame').src = `https://www.youtube-nocookie.com/embed/${key}`;
        } else {
            vidArea.style.display = 'none';
        }
    } catch(e) {
        if (isAbortError(e)) return;
        // Sem trailer é um estado normal: só esconde a área, sem aviso
        console.error('Erro ao carregar trailer:', e);
        document.getElementById('video-area').style.display = 'none';
        document.getElementById('trailer-frame').src = '';
    }
}

// Sem streaming: filme em cartaz no Brasil ou com estreia marcada ganha o aviso no lugar de "Indisponível"
const CINEMA_ICON = ph('popcorn', { weight: 'duotone', cls: 'icon icon-20' });
async function cinemaNote(type, detailsPromise) {
    if (type !== 'movie') return '';
    try {
        const today = localDay();
        return cinemaLabel(cinemaStatus((await detailsPromise)?.release_dates, today), today);
    } catch {
        return ''; // sem as datas, fica o aviso de sempre
    }
}

async function loadProviders(f, type, signal, detailsPromise) {
    try {
        const pData = await tmdbGet(`/${type}/${f.id}/watch/providers`, { language: null }, { signal });
        if (signal.aborted) return; // resposta do cache não passa pelo abort
        const provDiv = document.getElementById('m-providers');
        provDiv.innerHTML = '';
        if(pData.results?.BR?.flatrate) {
            const link = pData.results.BR.link;
            watchProviders(pData.results.BR.flatrate).forEach(p => {
                provDiv.innerHTML += `<a href="${escapeHtml(link)}" target="_blank" rel="noopener" aria-label="Ver no ${escapeHtml(p.provider_name)} (abre em nova aba)"><img src="${IMG_URL+p.logo_path}" class="provider-logo" alt="" width="44" height="44" loading="lazy" title="Ver no ${escapeHtml(p.provider_name)}"></a>`;
            });
        } else {
            const note = await cinemaNote(type, detailsPromise);
            if (signal.aborted) return;
            provDiv.innerHTML = note
                ? `<span class="cinema-note">${CINEMA_ICON}${escapeHtml(note)}</span>`
                : '<span class="text-tertiary text-small">Indisponível em streaming</span>';
        }
    } catch(e) {
        if (isAbortError(e)) return;
        console.error('Erro ao carregar plataformas:', e);
        showSectionError('m-providers', 'Não foi possível verificar onde assistir.');
    }
}

// Como sortear o próximo quando o título aberto saiu de um sorteio (null: não saiu)
let drawAgain = null;

function sortearOutro(button) {
    return whileBusy(button, async () => {
        await drawAgain();
        document.getElementById('modal-resultado').scrollTop = 0;
    });
}

export async function abrirModal(item, { drawAgain: again = null } = {}) {
    // O tipo fica no próprio título aberto: quem o lê depois (histórico, episódios, listas) não adivinha
    const mediaType = item.media_type || state.type;
    const f = { ...item, media_type: mediaType };
    state.currentMovie = f;
    const signal = latestSignal('title');
    const type = getTmdbEndpoint(mediaType);

    const titleEl = document.getElementById('m-title');
    titleEl.innerText = getTitle(f);
    titleEl.dataset.size = titleSize(getTitle(f));
    document.getElementById('m-desc').innerText = f.overview || "Sem sinopse.";
    renderTagline(); // a frase do título anterior não fica enquanto os detalhes chegam

    // Links de crítica: RT por busca no título; IMDb só se houver imdb_id (séries precisam de external_ids)
    const linkImdb = document.getElementById('link-imdb');
    const linkRt = document.getElementById('link-rt');
    linkRt.href = `https://www.rottentomatoes.com/search?search=${encodeURIComponent(f.original_title || f.original_name || getTitle(f))}`;
    linkImdb.hidden = true;
    renderFacts(f, type);
    const ambient = document.getElementById('m-ambient');
    ambient.style.backgroundImage = f.poster_path ? `url("${IMG_URL + f.poster_path}")` : (f.backdrop_path ? `url("${IMG_URL + f.backdrop_path}")` : 'none');
    document.getElementById('m-poster').src = f.backdrop_path ? IMG_URL + f.backdrop_path : (f.poster_path ? IMG_URL + f.poster_path : '');

    // Mostra "Sortear outro" só para o que veio de um sorteio
    drawAgain = again;
    document.getElementById('btn-sortear-outro').hidden = !drawAgain;

    // Limpa o título anterior antes de abrir: as seções abaixo chegam depois
    document.getElementById('video-area').style.display = 'none';
    document.getElementById('trailer-frame').src = '';
    showSectionLoading('cast-list', 'Carregando elenco…');
    showSectionLoading('m-providers', 'Verificando onde assistir…');

    const btnV = document.getElementById('btn-visto');
    const btnS = document.getElementById('btn-salvar');

    const isSeries = type === 'tv';

    // Séries também: ao terminar todos os episódios, a série é marcada sozinha (episodes.js)
    setSeenButton(btnV, isWatched(f.id));

    const starIcon = ph('bookmark-simple', { weight: 'bold', cls: 'icon icon-16 icon-lead-4' });
    const removeIcon = ph('bookmark-simple', { weight: 'fill', cls: 'icon icon-16 icon-lead-4' });
    const saved = inWatchlist(f.id);
    const watchlistLabel = isSeries ? 'Quero Assistir' : 'Salvar';
    btnS.innerHTML = saved ? `${removeIcon}Remover da Lista` : `${starIcon}${watchlistLabel}`;
    btnS.classList.toggle('is-on', saved);

    // Reações, listas, roleta, histórico de sorteios, episódios, URL e desafios acompanham o título aberto
    const opened = emit('title:opened', { item: f, mediaType });

    initTitleTabs();
    setActiveTab('sec-sobre');
    openModal('modal-resultado');
    scroller().scrollTop = 0;

    const detailsPromise = titleDetails(mediaType, f.id, { signal });
    detailsPromise.catch(() => {}); // o erro é tratado por quem espera (fatos e onde assistir)
    await Promise.all([
        opened,
        loadImdbLink(f, type, signal),
        loadFacts(f, type, signal, detailsPromise),
        loadSimilar(f, type, mediaType, signal),
        loadCast(f, type, signal, detailsPromise),
        loadTrailer(f, type, signal),
        loadProviders(f, type, signal, detailsPromise),
    ]);
}

// O filme aberto acompanha a Biblioteca (a série, em episodes.js)
on('library:changed', () => {
    const movie = state.currentMovie;
    if (movie && !isSeriesType(movie.media_type)) setSeenButton(document.getElementById('btn-visto'), isWatched(movie.id));
});

// Fica aberto: o botão vira "Já visto" e aparece o "Como foi?", com o foco na primeira reação.
// Já visto: tocar de novo tira de Já assistidos, com "Desfazer" (o mesmo da Biblioteca).
async function marcarVistoAtual() {
    const movie = state.currentMovie;
    if (!movie) return;
    if (isWatched(movie.id)) {
        removeFromLibrary('vistos_obj', movie.id);
        return;
    }
    const isSeries = isSeriesType(movie.media_type);
    const btnV = document.getElementById('btn-visto');
    if (isSeries) btnV.disabled = true; // marcar a série inteira leva um instante: evita o segundo toque
    await salvarHistorico(movie);
    if (!(session.user.history || []).some(h => h.id === movie.id)) {
        if (isSeries && state.currentMovie === movie) btnV.disabled = false;
        return;
    }
    // "Já vi" numa série marca todas as temporadas (e assim sai do "Quero Assistir")
    // (markWholeSeries já avisa a biblioteca; sem temporadas para marcar, avisa aqui)
    if (!(isSeries && await markWholeSeries(movie))) await emit('library:changed');
    if (state.currentMovie !== movie) return;
    setSeenButton(btnV, true);
    if (isModalOpen('modal-resultado')) {
        document.querySelector('#m-reactions [data-action="reactTitle"]')?.focus();
    }
}

// Salvou (não tirou): o pôster voa do botão até a Biblioteca enquanto o título fecha
async function toggleSalvarAtual() {
    const movie = state.currentMovie;
    const from = document.getElementById('btn-salvar').getBoundingClientRect();
    const wasSaved = inWatchlist(movie.id);
    await toggleWatchlist(movie);
    fecharModal();
    if (!wasSaved && inWatchlist(movie.id)) flyToLibrary(from, tmdbImage(movie.poster_path, 'w185'));
}

// Fechar pela pessoa (Esc, tocar fora, "Fechar", arrastar) também para o trailer e o carregamento
onModalClose('modal-resultado', fecharModal);

export function fecharModal() {
    closeModal('modal-resultado');
    document.getElementById('trailer-frame').src = "";
    latestSignal('title'); // cancela o que ainda estava carregando
    emit('title:closed');
}

// COMPARTILHAR

registerActions({
    click: {
        abrirEpisodios: el => abrirEpisodios(Number(el.dataset.id), el.dataset.media),
        carregarDetalhes: el => carregarDetalhes(Number(el.dataset.id), el.dataset.media),
        goTitleSection: el => goTitleSection(el.dataset.arg),
        marcarVistoAtual,
        sortearOutro,
        toggleSalvarAtual,
    },
});
