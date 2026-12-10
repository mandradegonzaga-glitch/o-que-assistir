// Títulos guardados antes de a nota ir junto (database/title_rating.sql e sorteio_rating.sql):
// a nota vem do TMDB ao entrar (titleDetails: o segundo pedido sai do cache). O que se guarda
// daqui em diante já leva a nota; um título que o TMDB não devolver fica sem, como os sem nota de origem.
import { titleDetails } from '../api/tmdb.js';
import { storedRating } from '../domain/mediaItem.js';

// items: [{ id, type }] → Map id → nota, só dos que vieram
export async function fetchRatings(items) {
    const results = await Promise.allSettled(items.map(item => titleDetails(item.type, item.id)));
    return new Map(items.flatMap((item, i) => {
        const rating = results[i].status === 'fulfilled' ? storedRating(results[i].value) : null;
        return rating ? [[item.id, rating]] : [];
    }));
}
