import { getMoodGenres } from './moods.js';
import { SHOWCASES, getTmdbEndpoint } from './mediaItem.js';
import { localDay } from '../utils/date.js';

export const MY_PROVIDERS_VALUE = 'minhas';
// A última opção de "Onde assistir" não filtra: leva à escolha das plataformas no perfil
export const CHOOSE_PROVIDERS_VALUE = 'escolher';

// "Gêneros" que o TMDB não tem: viram palavra-chave (207317 = christmas, conferido no TMDB)
const SPECIAL_GENRES = { natal: { keywords: '207317' } };

// Valores que um filtro aceita (um link editado à mão pode trazer qualquer coisa)
export const isGenreFilter = value => /^[\d,]+$/.test(value) || Object.hasOwn(SPECIAL_GENRES, value);
export const isProviderFilter = value => /^\d+$/.test(value) || value === MY_PROVIDERS_VALUE;

export function normalizeProviderIds(ids) {
  if (!Array.isArray(ids)) return [];
  return [...new Set(ids.map(String).filter(id => /^\d+$/.test(id)))];
}

// Pedido ao /discover do TMDB com os filtros do app; type é o tipo do app (MEDIA_TYPES)
export function discoverRequest(type, filters = {}) {
  const {
    genre = '',
    mood = '',
    provider = '',
    duration = '',
    yearFrom = '',
    yearTo = '',
    personId = null,
    country = '',
    minVotes = 50,
    minRating = null,
    sortBy = 'popularity.desc',
    releases = null, // { today: Date } → só lançamentos recentes (ver releaseWindow)
    // O app sugere o que dá para ver hoje em casa: sem plataforma escolhida, só o que está em
    // streaming no Brasil (assinatura, grátis ou com anúncios). O Top 10 desliga para mostrar o
    // que está em alta, cinema incluído; lançamentos já têm a regra deles.
    streaming = true,
  } = filters;
  const endpoint = getTmdbEndpoint(type);
  const showcase = SHOWCASES[type];

  // Gênero escolhido à mão vence o clima
  const moodGenres = genre ? null : getMoodGenres(mood, endpoint);
  const special = SPECIAL_GENRES[genre];
  const params = {
    sort_by: sortBy,
    'vote_count.gte': Math.min(minVotes, showcase?.max_votes ?? Infinity),
    'vote_average.gte': minRating,
    // Dorama, anime e novela já têm a origem deles: o país escolhido não vale aí
    with_origin_country: showcase ? showcase.origin : country,
    with_genres: withShowcaseGenre(showcase?.genre, (special ? '' : genre) || moodGenres?.with),
    with_keywords: special?.keywords,
    without_genres: [showcase?.without, moodGenres?.without].filter(Boolean).join('|'),
    with_people: personId,
    ...(provider
      ? { with_watch_providers: provider, watch_region: 'BR' }
      : streaming && !releases && { with_watch_monetization_types: 'flatrate|free|ads', watch_region: 'BR' }),
    ...RUNTIME[duration],
  };

  // Lançamentos: o período deles vale no lugar dos anos escolhidos
  if (releases) {
    const w = releaseWindow(endpoint, releases.today);
    Object.assign(params, endpoint === 'tv'
      ? { 'first_air_date.gte': w.from, 'first_air_date.lte': w.to }
      : { 'release_date.gte': w.from, 'release_date.lte': w.to, with_release_type: 4, region: 'BR' });
  } else if (yearFrom || yearTo) {
    const dateField = endpoint === 'tv' ? 'first_air_date' : 'primary_release_date';
    params[`${dateField}.gte`] = `${yearFrom || '1900'}-01-01`;
    params[`${dateField}.lte`] = `${yearTo || new Date().getFullYear()}-12-31`;
  }

  return { path: `/discover/${endpoint}`, params };
}

// O gênero que a vitrine exige vai junto ("e") com o escolhido. O TMDB não mistura "e" com "ou"
// (16,35|10751 vira só 16 e 35; conferido em 2026-12-05): de uma lista "ou" do clima vai o primeiro,
// e se a lista já inclui o gênero da vitrine (Leve inclui Animação), basta ele
function withShowcaseGenre(required, chosen) {
  if (!required) return chosen;
  const options = chosen ? chosen.split('|') : [];
  if (!options.length || options.includes(required)) return required;
  return `${required},${options[0]}`;
}

const RUNTIME = {
  short: { 'with_runtime.lte': 90 },
  medium: { 'with_runtime.gte': 90, 'with_runtime.lte': 120 },
  long: { 'with_runtime.gte': 120 },
};

export function getRandomPage(max = 5) {
  return Math.floor(Math.random() * max) + 1;
}

// Filme: o que chegou ao digital (streaming, aluguel) no Brasil nos últimos 45 dias.
// Série e dorama: o que estreou nos últimos 60 dias (séries saem em ritmo mais lento).
export const RELEASE_DAYS = { movie: 45, tv: 60 };

// Sem nome em português o TMDB devolve o original (조선…, กฎ…): para quem lê aqui, fica de fora
export const hasLatinTitle = item => /[A-Za-zÀ-ÿ]/.test(item?.title || item?.name || '');

export function releaseWindow(endpoint, today = new Date()) {
  const days = RELEASE_DAYS[endpoint === 'tv' ? 'tv' : 'movie'];
  const from = new Date(today.getFullYear(), today.getMonth(), today.getDate() - days);
  return { from: localDay(from), to: localDay(today), days };
}

// Selo "Estreia" nos pôsteres: lançado dentro do mesmo período da lista de Lançamentos
export function isRecentRelease(item, type, today = new Date()) {
  const endpoint = getTmdbEndpoint(type);
  const date = String((endpoint === 'tv' ? item?.first_air_date : item?.release_date) || '').slice(0, 10);
  const w = releaseWindow(endpoint, today);
  return Boolean(date) && date >= w.from && date <= w.to;
}

// Selo "Nova temporada" nas séries que a pessoa segue: uma temporada da 2ª em diante (a 1ª é a
// estreia da série; a 0, especiais) estreou no mesmo período das séries em Lançamentos.
// `series` são os detalhes do TMDB (/tv/{id}), com `seasons`.
export function hasNewSeason(series, today = new Date()) {
  const w = releaseWindow('tv', today);
  return (series?.seasons || []).some(s => s.season_number > 1 && s.air_date && s.air_date >= w.from && s.air_date <= w.to);
}
