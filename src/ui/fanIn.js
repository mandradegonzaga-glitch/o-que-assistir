// Pôsteres que se abrem em leque e se acomodam na grade (efeito do clleancode, o mesmo da Biblioteca).
// Aqui só as medidas: de onde cada um sai (--fan-x, --fan-y, --fan-turn). O movimento é do CSS (.is-fanning-in).
import { tmdbImage } from '../domain/mediaItem.js';
import { afterAnimations, prefersReducedMotion } from './motion.js';

const FAN = 5; // os do leque; os outros saem de trás dele
const TURN = 11; // graus entre um e outro

// Quem abre um link nunca viu estes pôsteres: sem esperar os do leque, ele abria com cartões vazios.
// Numa conexão lenta a lista abre assim mesmo, depois deste limite.
const WAIT_MS = 1200;

export function fanPostersReady(paths) {
  const loads = paths.filter(Boolean).slice(0, FAN).map(path => {
    const image = new Image();
    image.src = tmdbImage(path);
    return image.decode().catch(() => {}); // sem a imagem, o cartão vazio serve
  });
  return Promise.race([Promise.all(loads), new Promise(resolve => { setTimeout(resolve, WAIT_MS); })]);
}

export async function fanIn(grid) {
  const cards = [...grid.children];
  if (prefersReducedMotion() || cards.length < 2) return;
  const boxes = cards.map(card => card.getBoundingClientRect());
  const area = grid.getBoundingClientRect();
  const fan = Math.min(FAN, cards.length);
  const middle = (fan - 1) / 2;
  const { width, height } = boxes[0];
  // O leque abre no meio da primeira tela da lista, não no meio de uma lista de 50 títulos
  const centerX = area.left + area.width / 2;
  const centerY = area.top + Math.min(area.height, height * 2) / 2;
  cards.forEach((card, i) => {
    const step = Math.min(i, fan - 1) - middle;
    card.style.setProperty('--fan-x', `${centerX - (boxes[i].left + width / 2) + step * width * 0.42}px`);
    card.style.setProperty('--fan-y', `${centerY - (boxes[i].top + height / 2) + step * step * 7}px`);
    card.style.setProperty('--fan-turn', `${step * TURN}deg`);
    card.style.setProperty('--fan-order', Math.min(i, fan));
  });
  grid.classList.add('is-fanning-in');
  await afterAnimations(grid);
  grid.classList.remove('is-fanning-in');
}
