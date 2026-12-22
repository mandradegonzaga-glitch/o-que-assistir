// Medalhas das conquistas (perfil e perfil do amigo), dentro de um [data-medals]: só uma fica aberta nele. O anel em volta diz quanto já foi feito;
// tocar numa abre, logo abaixo da linha dela, o que ela pede e quanto falta.
import { formatCount } from '../utils/format.js';
import { registerActions } from './actions.js';
import { BADGE_ICONS } from './badgeIcons.js';
import { afterAnimations, prefersReducedMotion } from './motion.js';

const disc = ({ badge, unlocked, current, goal }) =>
  `<span class="medal__disc${unlocked ? ' is-unlocked' : ''}" data-color="${badge.color}" style="--done:${current / goal}" aria-hidden="true">${BADGE_ICONS[badge.icon]}</span>`;

function stateText({ unlocked, current, goal, counted }) {
  if (unlocked) return 'Desbloqueada';
  return counted ? `${formatCount(current)} de ${formatCount(goal)}` : 'Ainda não desbloqueada';
}

function medalItems(status, index) {
  const { badge, unlocked } = status;
  const item = document.createElement('li');
  item.innerHTML = `<button type="button" class="medal${unlocked ? ' unlocked' : ''}" style="--i:${index}" data-action="toggleMedal" aria-expanded="false">
    ${disc(status)}<span class="medal__name">${badge.name}</span><span class="sr-only">, ${unlocked ? 'desbloqueada' : 'bloqueada'}</span></button>`;
  const detail = document.createElement('li');
  detail.className = 'medal-detail';
  detail.hidden = true;
  detail.innerHTML = `<p>${badge.desc}</p><p class="medal-detail__state">${stateText(status)}</p>`;
  return [item, detail];
}

// firstIndex: posição da primeira medalha na tela, para a entrada seguir de um grupo para o outro
export function medalGrid(statuses, firstIndex = 0) {
  const list = document.createElement('ul');
  list.className = 'medals';
  list.append(...statuses.flatMap((status, i) => medalItems(status, firstIndex + i)));
  return list;
}

// Uma linha com a medalha e o que falta ("Mais perto de sair")
export function medalRow(status) {
  const row = document.createElement('li');
  row.className = 'medal-row';
  row.innerHTML = `${disc(status)}<span class="medal-row__text"><strong>${status.badge.name}</strong><span>${status.badge.desc}</span></span>
    ${status.counted ? `<span class="medal-row__count">${stateText(status)}</span>` : ''}`;
  return row;
}

function toggleMedal(button) {
  const open = button.getAttribute('aria-expanded') !== 'true';
  button.closest('[data-medals]').querySelectorAll('.medal[aria-expanded="true"]').forEach(close);
  button.setAttribute('aria-expanded', String(open));
  button.parentElement.nextElementSibling.hidden = !open;
}

function close(button) {
  button.setAttribute('aria-expanded', 'false');
  button.parentElement.nextElementSibling.hidden = true;
}

// Entram uma a uma quando aparecem na tela pela primeira vez desde que o app abriu
export function enterMedalsOnce(container) {
  if (prefersReducedMotion()) return;
  container.classList.add('is-waiting');
  const observer = new IntersectionObserver(async ([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    container.classList.replace('is-waiting', 'is-entering');
    await afterAnimations(container);
    container.classList.remove('is-entering');
  });
  observer.observe(container);
}

registerActions({
  click: {
    toggleMedal,
  },
});
