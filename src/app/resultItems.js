// Pôster de título nas listas do Início: os resultados da busca, as fileiras Em alta e
// Lançamentos (src/app/homeLists.js) e Seus últimos sorteios (sorteioHistory.js). Tocar abre a
// página do título. Título guardado com o tipo (media_type, como no histórico) abre nesse tipo;
// os do TMDB, no tipo da lista.
import { isRecentRelease } from '../domain/filters.js';
import { getTitle, getYear } from '../domain/mediaItem.js';
import { session } from '../state/appState.js';
import { posterImg } from '../ui/icons.js';
import { ph } from '../ui/phosphor.js';
import { escapeHtml } from '../utils/escapeHtml.js';
import { formatRating } from '../utils/format.js';

const POSTER_STAR = ph('star', { weight: 'fill', cls: 'icon' });

function itemHtml(f, i, { rank, type: listType, seenIds }) {
    const type = f.media_type || listType;
    const title = getTitle(f);
    const seen = seenIds.has(f.id);
    const rating = f.vote_average ? formatRating(f.vote_average) : '';
    const premiere = isRecentRelease(f, type);
    const label = [title, rank && `posição ${i + 1}`, rating && `nota ${rating}`, premiere && 'estreia', seen && 'já visto'].filter(Boolean).join(', ');
    const year = getYear(f);
    // Os selos ficam presos ao pôster (o nome e o ano vêm embaixo dele)
    const bottom = [
        premiere && '<span class="poster-badge poster-badge--premiere">Estreia</span>',
        seen && '<span class="poster-badge poster-badge--seen">Já vi</span>',
    ].filter(Boolean).join('');
    // --i: entrada em sequência (CSS), até o 10º
    return `<button type="button" class="result-item" aria-label="${escapeHtml(label)}" data-action="carregarDetalhes" data-id="${f.id}" data-media="${type}" style="--i:${Math.min(i, 9)}">
                <span class="result-item__poster">
                    ${rank ? `<span class="result-rank">${i + 1}º</span>` : ''}
                    ${rating ? `<span class="poster-badge poster-badge--rating" aria-hidden="true">${POSTER_STAR}${rating}</span>` : ''}
                    ${bottom ? `<span class="poster-badges" aria-hidden="true">${bottom}</span>` : ''}
                    ${posterImg(f.poster_path, { alt: escapeHtml(title) })}
                </span>
                <span class="result-item__name" aria-hidden="true">${escapeHtml(title)}</span>
                ${year ? `<span class="result-item__year" aria-hidden="true">${year}</span>` : ''}
            </button>`;
}

// Só os que têm pôster; rank numera na ordem da lista (1º, 2º...)
export function resultItems(list, { type, rank = false }) {
    const seenIds = new Set((session.user?.history || []).map(h => h.id));
    return list.filter(f => f.poster_path).map((f, i) => itemHtml(f, i, { rank, type, seenIds }));
}
