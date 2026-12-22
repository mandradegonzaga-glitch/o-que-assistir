// Fundo com a cor de um pôster (.poster-ambient): a própria imagem, enorme e desfocada, no alto da janela
import { tmdbImage } from '../domain/mediaItem.js';

export function setPosterAmbient(el, path) {
  el.style.backgroundImage = path ? `url("${tmdbImage(path)}")` : 'none';
}
