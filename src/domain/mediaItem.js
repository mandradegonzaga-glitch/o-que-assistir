import { IMG_BASE } from '../config/constants.js';

// Cada tipo do app e seus nomes. A cor de cada um é o token --type-<tipo> de style.css
export const MEDIA_KIND = {
  movie: { one: 'Filme', many: 'Filmes', a: 'Um filme' },
  tv: { one: 'Série', many: 'Séries', a: 'Uma série' },
  dorama: { one: 'Dorama', many: 'Doramas', a: 'Um dorama' },
  anime: { one: 'Anime', many: 'Animes', a: 'Um anime' },
  novela: { one: 'Novela', many: 'Novelas', a: 'Uma novela' },
};
export const MEDIA_TYPES = Object.keys(MEDIA_KIND);

// Vitrines do app: o TMDB não tem "dorama", "anime" nem "novela". São séries de uma origem, que
// precisam ter (genre) ou não ter (without) um gênero. Dorama: coreana, sem animação. Anime:
// japonesa de animação. Novela: gênero Novela (10766), só brasileira (pedido do usuário, 2026-12-05).
// `origin_note`: por que o filtro de país fica desligado nela. `max_votes`: teto para o mínimo de
// votos, porque novela brasileira tem poucos no TMDB (69 com 20+ votos, 238 com 5+, em 2026-12-05)
export const SHOWCASES = {
  dorama: { origin: 'KR', without: '16', origin_note: 'Doramas já são coreanos' },
  anime: { origin: 'JP', genre: '16', origin_note: 'Animes já são japoneses' },
  novela: { origin: 'BR', genre: '10766', origin_note: 'Novelas já são brasileiras', max_votes: 10 },
};

// Os mesmos critérios, nos parâmetros do /discover do TMDB
export function showcaseParams(type) {
  const { origin, genre, without } = SHOWCASES[type];
  return { with_origin_country: origin, ...(genre && { with_genres: genre }), ...(without && { without_genres: without }) };
}

export const isSeriesType = type => type !== 'movie' && type in MEDIA_KIND;

// A vitrine de uma série, pelo país e pelos gêneros (genre_ids na busca, genres nos detalhes).
// Sem gêneros conhecidos, uma coreana continua dorama, como sempre foi
export function showcaseOf(item) {
  const origins = Array.isArray(item?.origin_country) ? item.origin_country : [];
  const genres = (item?.genre_ids || item?.genres?.map(g => g.id) || []).map(String);
  return Object.keys(SHOWCASES).find(type => {
    const { origin, genre, without } = SHOWCASES[type];
    return origin.split('|').some(c => origins.includes(c))
      && (!genre || genres.includes(genre))
      && (!without || !genres.includes(without));
  }) || null;
}

export function getTitle(item) {
  return item.title || item.name || '';
}

export function getYear(item) {
  const date = item.release_date || item.first_air_date || '';
  return date.split('-')[0] || '';
}

// As vitrines (dorama, anime, novela) são séries no TMDB
export function getTmdbEndpoint(appType) {
  return appType in SHOWCASES ? 'tv' : appType;
}

// Caminho de imagem do TMDB, como o banco aceita (CHECK em database/title_shares.sql e user_lists.sql): só isso vai para o banco e para o HTML
export const isPosterPath = path => typeof path === 'string' && /^\/[A-Za-z0-9_-]{1,100}\.(jpg|jpeg|png|webp)$/.test(path);

export function tmdbImage(path, size = 'w500') {
  return path ? `${IMG_BASE}${size}${path}` : '';
}

// Nota do TMDB guardada com o título salvo (biblioteca, listas, banco): vem do TMDB (vote_average)
// ou do que já estava guardado (rating). Uma casa; sem nota, zero ou fora de 0 a 10: null
export function storedRating(item) {
  const n = Number(item?.vote_average ?? item?.rating);
  return Number.isFinite(n) && n > 0 && n <= 10 ? Math.round(n * 10) / 10 : null;
}

// O título guardado só ganha `rating` quando há nota: os salvos antes da coluna ficam como eram
export function withRating(stored, source) {
  const rating = storedRating(source);
  return rating ? { ...stored, rating } : stored;
}

// Completa a nota dos guardados sem ela (ratings: Map id → nota, vinda do TMDB); o resto fica como era
export const fillRatings = (items, ratings) =>
  items.map(item => (item.rating || !ratings.has(item.id) ? item : { ...item, rating: ratings.get(item.id) }));

// Forma em que um título do TMDB é guardado na biblioteca e nas listas. A data de estreia vai junto
// quando o TMDB a tem (a Biblioteca conta os dias até ela; os salvos antes da coluna ficam sem)
export function toLibraryItem(item, fallbackType) {
  const stored = withRating({ id: item.id, poster: item.poster_path, title: getTitle(item), type: item.media_type || fallbackType }, item);
  const release = item.release_date || item.first_air_date;
  return release ? { ...stored, release } : stored;
}

// O caminho de volta: o título salvo no formato do TMDB, para o que trabalha com listas do TMDB
// (o sorteio da lista). Sem tipo guardado, filme, como nos salvos mais antigos
export function fromLibraryItem(item) {
  return { id: item.id, poster_path: item.poster, title: item.title, media_type: item.type || 'movie', vote_average: item.rating };
}

