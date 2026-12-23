// Imagem do cartão "Seu gosto" para compartilhar, em 1080x1350 como o ingresso do título: a cor de
// um pôster da pessoa no fundo, o gosto numa frase e o que combina com ela em leque.
import { DISPLAY, TEXT, balanceLines, drawBlurred, drawCover, glueShortWords, loadImage, wrapLines } from '../ui/canvasImage.js';
import { themeColor } from '../ui/themeColor.js';

const WIDTH = 1080;
const HEIGHT = 1350;
const PAD = 88;
const LINE_SIZE = 92;
const POSTER_W = 350;
const POSTER_H = POSTER_W * 1.5;
const FAN_STEP = 262;
const FAN_TURN = Math.PI / 26;
const FAN_DROP = 26;

function drawPoster(ctx, image, cx, cy, side) {
  ctx.save();
  ctx.translate(cx + side * FAN_STEP, cy + Math.abs(side) * FAN_DROP);
  ctx.rotate(side * FAN_TURN);
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 48;
  ctx.shadowOffsetY = 18;
  ctx.beginPath();
  ctx.roundRect(-POSTER_W / 2, -POSTER_H / 2, POSTER_W, POSTER_H, 24);
  ctx.fillStyle = themeColor('--bg-card');
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.clip();
  drawCover(ctx, image, -POSTER_W / 2, -POSTER_H / 2, POSTER_W, POSTER_H);
  ctx.restore();
}

export async function drawTasteCard(card, matches) {
  await Promise.all([
    document.fonts.load(`700 ${LINE_SIZE}px ${TEXT}`),
    document.fonts.load(`500 36px ${TEXT}`),
    document.fonts.load(`900 44px ${DISPLAY}`),
  ]).catch(() => {});
  const [ambient, ...posters] = await Promise.all([card.posterPath, ...matches.map(m => m.poster_path)].map(path => loadImage(path, 'w500')));
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = themeColor('--bg-primary');
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  if (ambient) {
    ctx.globalAlpha = 0.5;
    drawBlurred(ctx, ambient, 0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
    const fade = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    fade.addColorStop(0, 'rgba(0, 0, 0, 0.25)');
    fade.addColorStop(1, 'rgba(0, 0, 0, 0.7)');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
  }

  const muted = themeColor('--text-secondary');
  ctx.textAlign = 'left';
  ctx.fillStyle = muted;
  ctx.font = `500 36px ${TEXT}`;
  ctx.fillText(wrapLines(ctx, card.title, WIDTH - PAD * 2, 1)[0], PAD, 132);
  if (card.decade) ctx.fillText(card.decade, PAD, HEIGHT - 84);

  ctx.fillStyle = themeColor('--text-primary');
  ctx.font = `700 ${LINE_SIZE}px ${TEXT}`;
  ctx.letterSpacing = '-2px';
  const text = glueShortWords(card.line.short);
  const lines = balanceLines(ctx, text, WIDTH - PAD * 2, wrapLines(ctx, text, WIDTH - PAD * 2, 3));
  lines.forEach((line, i) => ctx.fillText(line, PAD, 244 + i * LINE_SIZE * 1.08));
  ctx.letterSpacing = '0px';

  const shown = posters.filter(Boolean);
  const top = 244 + (lines.length - 1) * LINE_SIZE * 1.08 + 60;
  const bottom = HEIGHT - 150;
  // As pontas primeiro: o do meio fica por cima
  shown.map((image, i) => ({ image, side: i - (shown.length - 1) / 2 }))
    .sort((a, b) => Math.abs(b.side) - Math.abs(a.side))
    .forEach(({ image, side }) => drawPoster(ctx, image, WIDTH / 2, (top + bottom) / 2, side));

  ctx.textAlign = 'right';
  ctx.fillStyle = themeColor('--accent-primary');
  ctx.font = `900 44px ${DISPLAY}`;
  ctx.fillText('O QUE ASSISTIR?', WIDTH - PAD, HEIGHT - 84);
  return canvas;
}
