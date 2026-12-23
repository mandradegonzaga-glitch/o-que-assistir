// O círculo de uma pessoa ({ name, avatar }, de src/domain/profileName.js): a foto, o desenho montado
// ou a inicial do nome. Sem pessoa (convidado), um boneco. O nome sempre está escrito ao lado: o
// círculo é só visual.
import { supabaseDownloadAvatar } from '../api/supabase.js';
import { avatarSvg } from './avatarDrawing.js';
import { ph } from './phosphor.js';

// Fotos já baixadas: caminho → endereço local (a mesma pessoa aparece em várias telas)
const photos = new Map();

async function photoUrl(path) {
  if (!photos.has(path)) {
    const { success, photo } = await supabaseDownloadAvatar(path);
    if (!success) return null;
    photos.set(path, URL.createObjectURL(photo));
  }
  return photos.get(path);
}

// A inicial fica até a foto chegar, e continua se ela não vier
async function showPhoto(face, path) {
  const url = await photoUrl(path);
  if (!url) return;
  const image = document.createElement('img');
  image.alt = '';
  image.src = url;
  face.replaceChildren(image);
}

export function fillAvatar(el, person) {
  // Um rosto novo a cada vez: a foto que chegar atrasada cai no rosto antigo, já fora da tela
  const face = document.createElement('span');
  face.className = 'avatar__face';
  if (!person) face.innerHTML = ph('user', { weight: 'bold' });
  else if (person.avatar?.look) face.innerHTML = avatarSvg(person.avatar.look);
  else face.textContent = person.name.charAt(0).toUpperCase();
  el.replaceChildren(face);
  if (person?.avatar?.path) showPhoto(face, person.avatar.path);
}

export function avatarEl(person, cls = '') {
  const el = document.createElement('span');
  el.className = `avatar ${cls}`.trim();
  el.setAttribute('aria-hidden', 'true');
  fillAvatar(el, person);
  return el;
}
