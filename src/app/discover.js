// Descobrir: filtros, sorteio, Top 10 e busca
import { isAbortError, latestSignal, titleDetails, tmdbGet } from '../api/tmdb.js';
import { ph } from '../ui/phosphor.js';
import { GENRE_NAMES } from '../domain/genres.js';
import { SURPRISE_QUALITY, surpriseGenres } from '../domain/surprise.js';
import { session, state } from '../state/appState.js';
import { showToast } from '../ui/feedback.js';
import { drawReveal } from '../ui/drawStack.js';
import { endReveal } from '../ui/revealStage.js';
import { SURPRISE_REASON, surpriseReveal } from '../ui/surpriseCard.js';
import { prefersReducedMotion } from '../ui/motion.js';
import { escapeHtml } from '../utils/escapeHtml.js';
import { getTmdbEndpoint, getTitle } from '../domain/mediaItem.js';
import { debounce } from '../utils/debounce.js';
import { personPhoto } from '../ui/icons.js';
import { on } from '../state/events.js';
import { registerActions } from '../ui/actions.js';
import { discoverRequest, fetchRandomPage, setFilters } from './filters.js';
import { resultItems } from './resultItems.js';
import { openDrawn } from './sorteioHistory.js';
import { carregarDetalhes } from './titleModal.js';
import { bindTitleSuggest } from '../ui/titleSuggest.js';
import { whileBusy } from '../ui/busy.js';

// Selos do pôster (repasse da etapa 1): a nota no canto de cima e "Estreia" no de baixo

const RECENT_DRAWS = 20;

// FILTRO ATOR: some na hora quando o campo fica curto; busca 300 ms depois da última tecla

const searchPersonSoon = debounce(searchPerson, 300);

function buscarPessoa(val) {
    if (val.length < 3) {
        searchPersonSoon.cancel();
        latestSignal('person'); // descarta uma busca que ainda estava a caminho
        document.getElementById('actor-list').style.display = 'none';
        return;
    }
    searchPersonSoon(val);
}

async function searchPerson(val) {
    try {
        const data = await tmdbGet('/search/person', { query: val }, { signal: latestSignal('person') });
        renderPersonSuggestions(data.results);
    } catch(e) {
        if (!isAbortError(e)) console.error('Erro ao buscar pessoa:', e);
    }
}

function renderPersonSuggestions(results) {
    const box = document.getElementById('actor-list');
    box.innerHTML = '';
    box.style.display = 'block';

    results.slice(0,5).forEach((p) => {
        const item = document.createElement('div');
        item.className = 'suggestion-item';
        item.setAttribute('role', 'option');
        item.setAttribute('tabindex', '0');
        item.dataset.action = 'selectPerson';
        item.dataset.id = p.id;
        item.dataset.name = p.name;
        item.innerHTML = `<img class="suggestion-img" src="${personPhoto(p.profile_path)}" alt="" width="36" height="36" loading="lazy"> ${escapeHtml(p.name)}`;
        box.appendChild(item);
    });
}

function selectPerson(id, name) {
    document.getElementById('actor-input').value = '';
    document.getElementById('actor-list').style.display = 'none';
    setFilters({ personId: id, personName: name });
}

// A pílula da pessoa mostra o filtro, venha ele da busca ou de um link
on('filters:changed', () => {
    const { personId, personName } = state.filters;
    document.getElementById('selected-person').style.display = personId ? 'flex' : 'none';
    document.getElementById('person-name').innerText = personName;
});


// Quem pode sair no sorteio: com pôster e fora da blacklist. Também é a pilha que aparece no
// sorteio (src/ui/drawStack.js): um título tirado da lista não passa nem de relance.
// `extra` filtra mais (ex.: só com sinopse, para a Sessão às escuras).
export const drawCandidates = (lista, extra = () => true) =>
    (lista || []).filter(m => m.poster_path && !session.blacklist.includes(m.id) && extra(m));

// Um dos candidatos: (se der) fora do que já foi visto e do que acabou de sair. null se não sobrar nenhum.
export function pickDraw(lista, extra = () => true) {
    const valid = drawCandidates(lista, extra);
    if (valid.length === 0) return null;
    const vistos = new Set((session.user?.history || []).map(h => h.id));
    const recentes = new Set(session.sorteioHistory.slice(0, RECENT_DRAWS).map(h => h.id));
    const novos = valid.filter(m => !recentes.has(m.id) && !vistos.has(m.id));
    const opcoes = novos.length > 0 ? novos : valid; // se só restar isso, repete em vez de falhar
    const escolhido = opcoes[Math.floor(Math.random() * opcoes.length)];
    return { ...escolhido, media_type: escolhido.media_type || state.type }; // cópia: a resposta fica no cache
}

// Detalhes completos (duração, temporadas, gêneros com nome); sem eles abre com o resumo
export async function withDetails(item) {
    try {
        return { ...item, ...await titleDetails(item.media_type, item.id), media_type: item.media_type };
    } catch (e) {
        console.error('Erro ao carregar detalhes do sorteado:', e);
        return item;
    }
}

// Surpreenda-me: gênero que a pessoa quase nunca vê, só títulos bem avaliados
function surpreendaMe() {
    return whileBusy(document.getElementById('btn-surpresa'), async () => {
        const quality = SURPRISE_QUALITY[state.type];
        let genreName = '';
        const sorteado = await surpriseReveal(async () => {
            for (const genre of surpriseGenres(session.user?.history, state.type).slice(0, 4)) {
                // Só o gênero muda: clima, duração, anos e pessoa ficam de fora; plataforma e país valem
                const request = discoverRequest({ ...quality, genre: String(genre), mood: '', duration: '', yearFrom: '', yearTo: '', personId: null });
                const escolhido = pickDraw(await fetchRandomPage(request, { maxPage: 3 }));
                if (!escolhido) continue;
                genreName = GENRE_NAMES[genre];
                return { item: escolhido, genre: genreName };
            }
            return null;
        }, withDetails);
        if (!sorteado) {
            showToast('Não achei uma surpresa com esses filtros. Tente outra plataforma.', 'error');
            return;
        }
        openDrawn(sorteado, { again: sortearFilme });
        endReveal();
        // Sem animação não há carta: o motivo vai no aviso
        if (prefersReducedMotion()) showToast(`${SURPRISE_REASON}: ${genreName}`);
    }, { failure: 'Erro na API.' });
}

// Lista para o sorteio: "Parecido com…" (recomendações do título informado) ou os filtros.
// null quando o título de "Parecido com…" não existe (o aviso já foi dado).
async function fetchDrawList(endpoint) {
    const similarInput = state.filters.similar;

    if (similarInput.length > 2) {
        const buscaData = await tmdbGet(`/search/${endpoint}`, { query: similarInput });
        if (!buscaData.results?.length) {
            showToast("Não encontrei esse título. Tente outro nome", "error");
            return null;
        }
        // Recomendações do primeiro resultado; sem elas, os similares
        const tituloEncontrado = buscaData.results[0];
        const recData = await tmdbGet(`/${endpoint}/${tituloEncontrado.id}/recommendations`);
        if (recData.results?.length) {
            showToast(`Buscando similares a "${getTitle(tituloEncontrado)}"...`);
            return recData.results;
        }
        const simData = await tmdbGet(`/${endpoint}/${tituloEncontrado.id}/similar`);
        return simData.results || [];
    }

    return fetchRandomPage(discoverRequest());
}

// Vale para o SORTEAR, a barra de baixo e o "Sortear outro": um sorteio por vez
export function sortearFilme() {
    const btn = document.getElementById('btn-sortear');
    return whileBusy(btn, async () => {
        const idle = btn.innerHTML;
        btn.innerHTML = ph('circle-notch', { weight: 'bold', cls: 'icon spin icon-16 icon-lead-8' }) + 'Buscando…';
        try {
            await drawFromFilters();
        } finally {
            btn.innerHTML = idle;
        }
    }, { failure: 'Erro na API.' });
}

async function drawFromFilters() {
    const endpoint = getTmdbEndpoint(state.type);
    // Os pôsteres da lista caem numa pilha e o sorteado fica por cima (src/ui/drawStack.js)
    const sorteado = await drawReveal(async () => {
        const lista = await fetchDrawList(endpoint);
        if (lista === null) return null;
        const escolhido = pickDraw(lista);
        if (!escolhido) {
            showToast("Nada encontrado (ou tudo na sua blacklist)", "error");
            return null;
        }
        return { item: escolhido, pool: drawCandidates(lista) };
    }, withDetails);
    if (sorteado) {
        openDrawn(sorteado, { again: sortearFilme });
        endReveal();
    }
}

function showSkeletonLoader() {
    const area = document.getElementById('results-area');
    area.innerHTML = '';
    area.style.display = 'grid';
    for (let i = 0; i < 10; i++) {
        area.innerHTML += '<div class="skeleton-card"></div>';
    }
}

// A busca pelo nome: do tipo escolhido (MEDIA_TYPES). As sugestões usam a mesma pesquisa
const searchTitles = (query, signal) => tmdbGet(`/search/${getTmdbEndpoint(state.type)}`, { query }, { signal });

// "Fechar" aparece só quando há resultados (de qualquer origem). Enquanto se digita, os títulos
// aparecem embaixo do campo; tocar abre o título, Enter mostra todos os resultados.
export function initHomeSearch() {
    bindTitleSuggest(document.getElementById('direct-search'), {
        search: async (query, signal) => ({ results: (await searchTitles(query, signal)).results, type: state.type }),
        onPick: item => carregarDetalhes(item.id, item.type),
    });
    const area = document.getElementById('results-area');
    const close = document.getElementById('results-close');
    if (!area || !close) return;
    const sync = () => { close.hidden = area.children.length === 0; };
    new MutationObserver(sync).observe(area, { childList: true });
    sync();
}

function fecharResultados() {
    document.getElementById('results-area').innerHTML = '';
    document.getElementById('direct-search').focus();
}

function renderResults(list) {
    const area = document.getElementById('results-area');
    area.innerHTML = resultItems(list, { type: state.type }).join('');
    area.style.display = 'grid';
}

// SEARCH HISTORY

async function buscarDireto() {
    const query = document.getElementById('direct-search').value;
    const area = document.getElementById('results-area');

    if(query.length < 2) {
        showToast("Digite pelo menos 2 caracteres", "error");
        return;
    }

    area.style.display = 'grid';

    showSkeletonLoader();

    try {
        const data = await searchTitles(query, latestSignal('search'));

        area.innerHTML = '';

        if(data.results.length === 0) {
            area.innerHTML = `
                <div class="empty-state grid-full">
                    <div class="empty-state-icon">${ph('magnifying-glass', { weight: 'duotone' })}</div>
                    <h3 class="empty-state-title">Nenhum resultado para "${escapeHtml(query)}"</h3>
                    <p class="empty-state-desc">Tente palavras diferentes ou verifique a ortografia</p>
                </div>
            `;
            return;
        }

        renderResults(data.results);
    } catch(e) {
        if (isAbortError(e)) return;
        console.error(e);
        showToast("Erro na busca", "error");
    }
}

registerActions({
    click: {
        buscarDireto,
        focusSearch: () => document.getElementById('direct-search').focus(),
        limparPessoa: () => setFilters({ personId: null }),
        surpreendaMe,
        selectPerson: el => selectPerson(Number(el.dataset.id), el.dataset.name),
        sortearFilme,
        fecharResultados,
    },
    input: {
        buscarPessoa: el => buscarPessoa(el.value),
    },
    enter: {
        buscarDireto,
    },
});
