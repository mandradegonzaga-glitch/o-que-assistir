// Uma imagem que voa em arco de um ponto a outro da tela: o pôster do Salvar até a Biblioteca, que
// dá um pulinho ao receber (captação de 2026-12-08, referência 60fps), o selo da reação até o
// carimbo da página do título (2026-12-09) e o vencedor do duelo até a chave (2026-12-21). Aqui só a geometria: duração, curva, forma e o arco
// ficam no CSS (.save-flight e variantes, .is-receiving), e o fim é esperado com afterAnimations.
import { afterAnimations, prefersReducedMotion } from './motion.js';

// A aba da Biblioteca que está à vista: a do topo (computador) ou a da barra de baixo (celular)
const libraryTab = () => [...document.querySelectorAll('[data-action="switchMode"][data-arg="library"]')]
  .find(tab => tab.checkVisibility());

const centerOf = rect => ({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });

// Voa de fromRect até o centro de toRect; endScale: o tamanho na chegada (sem ele, vale o do CSS)
export async function flyImage(fromRect, toRect, src, { cls = '', endScale } = {}) {
  const from = centerOf(fromRect);
  const to = centerOf(toRect);
  const dy = to.y - from.y;

  const flight = document.createElement('div');
  flight.className = `save-flight${cls ? ` ${cls}` : ''}`;
  flight.setAttribute('aria-hidden', 'true');
  flight.innerHTML = `<img src="${src}" alt="">`;
  Object.entries({
    '--x': `${from.x}px`, '--y': `${from.y}px`, '--w': `${fromRect.width}px`,
    '--dx': `${to.x - from.x}px`, '--dy': `${dy}px`,
    '--lift': `${Math.min(120, Math.abs(dy) * 0.3)}px`, // o arco sobe mais quando a viagem é longa
    ...(endScale ? { '--end-scale': String(endScale) } : {}),
  }).forEach(([name, value]) => flight.style.setProperty(name, value));
  document.body.append(flight);

  await afterAnimations(flight);
  flight.remove();
}

export async function flyToLibrary(fromRect, posterSrc) {
  const tab = libraryTab();
  if (!tab || !posterSrc || prefersReducedMotion()) return;
  await flyImage(fromRect, tab.getBoundingClientRect(), posterSrc);
  tab.classList.add('is-receiving');
  await afterAnimations(tab);
  tab.classList.remove('is-receiving');
}
