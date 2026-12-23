// O avatar guardado em profiles.avatar_url: a foto enviada (o caminho no bucket "avatars") ou o
// desenho montado (a lista de peças de src/ui/avatarDrawing.js). Vazio ou irreconhecível: null, e
// aparece a inicial.
const PHOTO = 'photo:';
const DRAWN = 'drawn:';
// <id da pessoa>/<arquivo>.jpg: nada além disso chega ao servidor de arquivos (nem endereço de fora)
const PHOTO_PATH = /^[\w-]+\/[\w-]+\.jpg$/;

export const photoAvatar = path => `${PHOTO}${path}`;
export const drawnAvatar = look => `${DRAWN}${new URLSearchParams(look)}`;

export function parseAvatar(text) {
  if (text?.startsWith(PHOTO)) {
    const path = text.slice(PHOTO.length);
    return PHOTO_PATH.test(path) ? { path } : null;
  }
  if (text?.startsWith(DRAWN)) return { look: Object.fromEntries(new URLSearchParams(text.slice(DRAWN.length))) };
  return null;
}
