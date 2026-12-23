// Cartão "Seu gosto" do perfil: o gosto numa frase, o pôster que dá a cor e o que combina com você.
// Lógica pura: quem busca no TMDB e desenha é src/app/tasteCard.js.
import { computeTasteDna, decadeLabel, genreIdsOf } from './tasteDna.js';
import { isSeriesType } from './mediaItem.js';

const MATCHES = 3;
const TIE_POINTS = 5;       // até esta diferença, em pontos, os dois gêneros dividem a frase
const SECOND_MIN_RATIO = 1 / 3; // abaixo disto do primeiro, o segundo gênero não entra na frase
const DECADE_MIN_TITLES = 2;

// O gênero dentro da frase: "Você é de [drama]", "com um pé [na ficção científica]"
export const GENRE_PHRASES = {
  28: ['ação', 'na ação'],
  12: ['aventura', 'na aventura'],
  16: ['animação', 'na animação'],
  35: ['comédia', 'na comédia'],
  80: ['filme policial', 'nos policiais'],
  99: ['documentário', 'nos documentários'],
  18: ['drama', 'no drama'],
  10751: ['filme de família', 'nos filmes de família'],
  14: ['fantasia', 'na fantasia'],
  36: ['filme histórico', 'nos históricos'],
  27: ['terror', 'no terror'],
  10402: ['musical', 'nos musicais'],
  9648: ['mistério', 'no mistério'],
  10749: ['romance', 'no romance'],
  878: ['ficção científica', 'na ficção científica'],
  10770: ['filme de TV', 'nos filmes de TV'],
  53: ['suspense', 'no suspense'],
  10752: ['filme de guerra', 'nos filmes de guerra'],
  37: ['faroeste', 'no faroeste'],
  10763: ['noticiário', 'nos noticiários'],
  10764: ['reality', 'nos realities'],
  10766: ['novela', 'nas novelas'],
  10767: ['talk show', 'nos talk shows'],
};

const capitalize = text => text.charAt(0).toUpperCase() + text.slice(1);

// you: para quem está no próprio perfil. short: na imagem, embaixo de "O gosto de Ana".
function tasteLine(first, second) {
  const [main] = GENRE_PHRASES[first.id];
  if (second && first.percent - second.percent <= TIE_POINTS) {
    const both = `meio ${main}, meio ${GENRE_PHRASES[second.id][0]}`;
    return { you: `Você é ${both}`, short: capitalize(both) };
  }
  const line = second && second.percent >= first.percent * SECOND_MIN_RATIO
    ? `${main}, com um pé ${GENRE_PHRASES[second.id][1]}`
    : main;
  return { you: `Você é de ${line}`, short: capitalize(line) };
}

// null enquanto nenhum título visto tem gênero: não há gosto para contar
export function tasteCard(history, { name }) {
  const dna = computeTasteDna(history);
  const [first, second] = dna.genres.filter(g => g.id !== 'other');
  if (!first) return null;
  return {
    title: name ? `O gosto de ${name}` : 'Meu gosto',
    line: tasteLine(first, second),
    decade: dna.decade?.count >= DECADE_MIN_TITLES ? `Década preferida: ${decadeLabel(dna.decade.decade).toLowerCase()}` : '',
    posterPath: history.find(e => e.poster && genreIdsOf(e).includes(first.id))?.poster || null,
    matchGenre: first.id,
  };
}

// Filmes conhecidos do gênero favorito (os gêneros do DNA são os de filme)
export const matchRequest = genre => ({
  path: '/discover/movie',
  params: { with_genres: String(genre), sort_by: 'vote_count.desc', include_adult: 'false', page: 1 },
});

// Os primeiros que a pessoa ainda não viu, com pôster. Só filmes vistos contam: os ids de série são outros.
export function unseenMatches(results, history) {
  const watched = new Set((history || []).filter(e => !isSeriesType(e?.type)).map(e => Number(e.id)));
  return (results || []).filter(r => r?.poster_path && !watched.has(r.id)).slice(0, MATCHES);
}
