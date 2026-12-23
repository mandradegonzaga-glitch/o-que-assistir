// Imagens para compartilhar, desenhadas num canvas: o ingresso do título (src/app/ticket.js) e o
// cartão "Seu gosto" (src/app/tasteCardImage.js). Fontes do app, imagens do TMDB com CORS,
// quebra de linha e o arquivo final (baixar ou mandar pelo compartilhar do sistema).
import { IMG_URL } from '../config/constants.js';
import { isTouch } from './share.js';

export const DISPLAY = "'Big Shoulders Display', 'Arial Narrow', sans-serif";
export const TEXT = "'Hanken Grotesk', system-ui, sans-serif";
const IMG_BASE = IMG_URL.replace(/[^/]+$/, '');

export function loadImage(path, size = 'w500') {
  return new Promise(resolve => {
    if (!path) { resolve(null); return; }
    const image = new Image();
    image.crossOrigin = 'anonymous'; // sem isso, o canvas fica bloqueado para exportar
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null); // imagem sem CORS ou fora do ar: o ingresso sai sem ela
    // Endereço próprio: a cópia que o navegador já guardou da imagem veio sem CORS e seria recusada
    image.src = `${IMG_BASE}${size}${path}?ingresso=1`;
  });
}

// Preenche a área inteira cortando as sobras; focusY escolhe que altura da imagem fica (0 = topo)
export function drawCover(ctx, image, x, y, w, h, focusY = 0.5) {
  const scale = Math.max(w / image.width, h / image.height);
  const sw = w / scale;
  const sh = h / scale;
  ctx.drawImage(image, (image.width - sw) / 2, (image.height - sh) * focusY, sw, sh, x, y, w, h);
}

// Desfoque que cobre a área; sem filtro no canvas, uma cópia minúscula ampliada faz o efeito
export function drawBlurred(ctx, image, x, y, w, h) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.filter = 'blur(48px)';
  if (ctx.filter === 'blur(48px)') {
    drawCover(ctx, image, x - 120, y - 120, w + 240, h + 240);
  } else {
    ctx.filter = 'none';
    const small = document.createElement('canvas');
    small.width = 24;
    small.height = Math.max(12, Math.round((24 * h) / w));
    drawCover(small.getContext('2d'), image, 0, 0, small.width, small.height);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(small, x, y, w, h);
  }
  ctx.restore();
}

// Quebra em palavras, ou em itens inteiros quando recebe uma lista (nomes do elenco não se partem)
export function wrapLines(ctx, text, maxWidth, maxLines) {
  const isList = Array.isArray(text);
  const sep = isList ? ' · ' : ' ';
  const lines = [];
  let line = '';
  // Só o espaço comum quebra: o espaço inseparável (\u00A0) mantém palavras juntas
  (isList ? text : text.split(/[ \t\n]+/)).filter(Boolean).forEach(word => {
    const candidate = line ? `${line}${sep}${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth || !line) line = candidate;
    else { lines.push(line); line = word; }
  });
  if (line) lines.push(line);
  if (lines.length <= maxLines) return lines;
  const cut = lines.slice(0, maxLines);
  let last = `${cut[maxLines - 1].replace(/[\s,.:;·-]+$/, '')}…`;
  // A linha cheia mais as reticências pode passar da largura: tira palavras até caber
  while (ctx.measureText(last).width > maxWidth && last.includes(' ')) {
    last = `${last.slice(0, last.lastIndexOf(' ')).replace(/[\s,.:;·-]+$/, '')}…`;
  }
  cut[maxLines - 1] = last;
  return cut;
}

// Artigos e preposições curtos (A, O, DE, DO...) presos à palavra seguinte: nenhuma linha termina em "ANÉIS: A"
export function glueShortWords(text) {
  let glued = text;
  let previous;
  do {
    previous = glued;
    glued = glued.replace(/(^|[\s\u00A0])([^\s\u00A0]{1,2}) (?=\S)/gu, '$1$2\u00A0');
  } while (glued !== previous);
  return glued;
}

// Mesmo número de linhas, mas com larguras parecidas, para o título não ficar com uma linha comprida e outra curta.
// Procura a menor largura que ainda cabe nas mesmas linhas (o título cortado com … fica como está).
export function balanceLines(ctx, text, maxWidth, lines) {
  if (lines.length < 2 || lines[lines.length - 1].endsWith('…')) return lines;
  let low = maxWidth / lines.length;
  let high = maxWidth;
  while (high - low > 2) {
    const mid = (low + high) / 2;
    if (wrapLines(ctx, text, mid, Infinity).length <= lines.length) high = mid;
    else low = mid;
  }
  return wrapLines(ctx, text, high, lines.length);
}

// Reduz a fonte até a palavra mais longa caber na largura: quebrar linha não resolve uma palavra só
export function fitTitleSize(ctx, text, maxWidth, startSize) {
  let size = startSize;
  ctx.font = `900 ${size}px ${DISPLAY}`;
  const longest = text.split(/[ \t\n]+/).reduce((a, b) => (ctx.measureText(b).width > ctx.measureText(a).width ? b : a), '');
  while (size > 40 && ctx.measureText(longest).width > maxWidth) {
    size -= 4;
    ctx.font = `900 ${size}px ${DISPLAY}`;
  }
  return size;
}

export const toBlob = canvas => new Promise(resolve => canvas.toBlob(resolve, 'image/png'));

export function slug(text) {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'titulo';
}

export function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const canShareFiles = file => isTouch() && Boolean(navigator.canShare?.({ files: [file] }));
