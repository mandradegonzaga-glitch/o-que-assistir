// Revelação da Sessão às escuras (etapa 6 parte 2, 2026-12-21): um disco escuro cobre a luz na cor
// do tipo até sobrar só o anel, e o pôster se abre de dentro dele. Tempos e curvas no CSS (.eclipse).
import { getTitle } from '../domain/mediaItem.js';
import { lettersHtml } from './letterReveal.js';
import { afterAnimations } from './motion.js';
import { posterFace, reveal, showPostersWhenLoaded } from './revealStage.js';

async function playEclipse({ item }, { scene: eclipse, caption }) {
    eclipse.querySelector('.eclipse__poster').innerHTML = posterFace(item);
    showPostersWhenLoaded(eclipse);
    eclipse.getBoundingClientRect(); // aplica o estado inicial antes de animar
    eclipse.classList.add('is-closing-in');
    await afterAnimations(eclipse);
    eclipse.classList.add('is-open');
    caption.innerHTML = lettersHtml(getTitle(item));
    navigator.vibrate?.(15);
    await Promise.all([afterAnimations(eclipse), afterAnimations(caption)]);
}

export const eclipseReveal = item => reveal({
    opening: `<div class="eclipse" aria-hidden="true">
        <span class="eclipse__light"></span>
        <span class="eclipse__shadow"></span>
        <span class="eclipse__poster"></span>
    </div>`,
    status: '',
    pick: async () => ({ item }),
    complete: full => full, // a Sessão às escuras já buscou os detalhes
    play: playEclipse,
});
