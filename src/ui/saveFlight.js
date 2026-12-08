// Salvar na página do título: o pôster voa do botão até a Biblioteca, que dá um pulinho ao
// receber (captação de 2026-12-08, referência 60fps). Aqui só a geometria: duração, curva e o
// arco ficam no CSS (.save-flight, .is-receiving), e o fim é esperado com afterAnimations.
import { afterAnimations, prefersReducedMotion } from './motion.js';

// A aba da Biblioteca que está à vista: a do topo (computador) ou a da barra de baixo (celular)
const libraryTab = () => [...document.querySelectorAll('[data-action="switchMode"][data-arg="library"]')]
  .find(tab => tab.checkVisibility());

const centerOf = rect => ({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });

export async function flyToLibrary(fromRect, posterSrc) {
  const tab = libraryTab();
  if (!tab || !posterSrc || prefersReducedMotion()) return;
  const from = centerOf(fromRect);
  const to = centerOf(tab.getBoundingClientRect());
  const dy = to.y - from.y;

  const poster = document.createElement('div');
  poster.className = 'save-flight';
  poster.setAttribute('aria-hidden', 'true');
  poster.innerHTML = `<img src="${posterSrc}" alt="">`;
  Object.entries({
    '--x': `${from.x}px`, '--y': `${from.y}px`,
    '--dx': `${to.x - from.x}px`, '--dy': `${dy}px`,
    '--lift': `${Math.min(120, Math.abs(dy) * 0.3)}px`, // o arco sobe mais quando a viagem é longa
  }).forEach(([name, value]) => poster.style.setProperty(name, value));
  document.body.append(poster);

  await afterAnimations(poster);
  poster.remove();
  tab.classList.add('is-receiving');
  await afterAnimations(tab);
  tab.classList.remove('is-receiving');
}
