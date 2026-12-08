// Fileira de pôsteres do Início (Em alta, Lançamentos, Seus últimos sorteios): no computador, 5
// pôsteres por vez e setas que passam 5 (pedido do usuário, sem barra de rolagem); no celular,
// arrastar. "Ver tudo" mostra a lista inteira em grade, ali mesmo. Quem enche a fileira manda o HTML.
import { prefersReducedMotion } from './motion.js';

export const posterListHtml = items => items.map(html => `<li>${html}</li>`).join('');

// Lista nova numa fileira: começa do 1º, com as setas certas
export function fillPosterRow(row, html) {
  const list = row.querySelector('.home-row__list');
  list.innerHTML = html;
  list.scrollLeft = 0;
  heading.delete(list);
  updateArrows(row);
}

// As setas valem o que cabe na tela: uma página de 5 (a largura visível mais o espaço entre dois).
// Dois toques rápidos contam a partir da página para onde a fileira já ia, não do meio do caminho.
const heading = new WeakMap();

function page(list, direction) {
  const style = getComputedStyle(list);
  const visible = list.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  const step = visible + parseFloat(style.columnGap || 0);
  const at = (heading.get(list) ?? list.scrollLeft) / step;
  const index = direction > 0 ? Math.floor(at + 0.01) + 1 : Math.ceil(at - 0.01) - 1;
  const left = Math.min(Math.max(index * step, 0), list.scrollWidth - list.clientWidth);
  heading.set(list, left);
  list.scrollTo({ left, behavior: prefersReducedMotion() ? 'instant' : 'smooth' });
}

function updateArrows(row) {
  const list = row.querySelector('.home-row__list');
  const end = list.scrollWidth - list.clientWidth;
  row.querySelector('.home-row__prev').disabled = list.scrollLeft <= 1;
  row.querySelector('.home-row__next').disabled = list.scrollLeft >= end - 1;
}

function toggleExpanded(button) {
  const open = button.getAttribute('aria-expanded') !== 'true';
  button.setAttribute('aria-expanded', String(open));
  button.textContent = open ? 'Ver menos' : 'Ver tudo';
  button.closest('.home-row').classList.toggle('is-expanded', open);
}

// Setas, "Ver tudo" e rolagem de uma fileira de pôsteres (.home-row com .home-row__list--posters)
export function initPosterRow(row) {
  const list = row.querySelector('.home-row__list');
  row.querySelector('.home-row__more').addEventListener('click', e => toggleExpanded(e.currentTarget));
  row.querySelector('.home-row__prev').addEventListener('click', () => page(list, -1));
  row.querySelector('.home-row__next').addEventListener('click', () => page(list, 1));
  list.addEventListener('scroll', () => updateArrows(row), { passive: true });
  list.addEventListener('scrollend', () => heading.delete(list));
  new ResizeObserver(() => updateArrows(row)).observe(list);
}
