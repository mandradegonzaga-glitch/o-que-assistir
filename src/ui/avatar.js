// O círculo de uma pessoa ({ name }, de src/domain/profileName.js): a inicial do nome. Sem pessoa
// (convidado), um boneco. O nome sempre está escrito ao lado: o círculo é só visual.
import { ph } from './phosphor.js';

export function fillAvatar(el, person) {
  if (person) el.textContent = person.name.charAt(0).toUpperCase();
  else el.innerHTML = ph('user', { weight: 'bold' });
}

export function avatarEl(person, cls = '') {
  const el = document.createElement('span');
  el.className = `avatar ${cls}`.trim();
  el.setAttribute('aria-hidden', 'true');
  fillAvatar(el, person);
  return el;
}
