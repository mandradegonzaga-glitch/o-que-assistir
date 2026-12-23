// Ajuste da foto no círculo do avatar. O canvas na tela já é a foto que será enviada: arrastar
// move, a barra e a pinça aproximam, as setas movem pelo teclado. Desenhar de novo no canvas também
// tira os dados escondidos da foto original (local, aparelho).
import { adjustCrop, cropSide, startCrop } from '../domain/photoCrop.js';

const WORK_SIDE = 1280; // menor lado da cópia de trabalho: 320 px de saída com o zoom no máximo
const KEY_STEP = 0.05;
const KEYS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

// Uma foto de câmera tem dezenas de megapixels: arrastar com ela inteira travaria em celular simples
function workingCopy(image) {
  const scale = Math.min(1, WORK_SIDE / Math.min(image.naturalWidth, image.naturalHeight));
  const copy = document.createElement('canvas');
  copy.width = Math.round(image.naturalWidth * scale);
  copy.height = Math.round(image.naturalHeight * scale);
  const ctx = copy.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#fff'; // PNG transparente: sem isto, o JPEG sairia com o fundo preto
  ctx.fillRect(0, 0, copy.width, copy.height);
  ctx.drawImage(image, 0, 0, copy.width, copy.height);
  return copy;
}

export function createPhotoCrop(canvas, zoomInput) {
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  const fingers = new Map();
  let photo = null;
  let crop = null;

  function adjust(change) {
    crop = adjustCrop(crop, change);
    zoomInput.value = crop.zoom;
    const side = cropSide(crop);
    ctx.drawImage(photo, crop.x - side / 2, crop.y - side / 2, side, side, 0, 0, canvas.width, canvas.height);
  }

  const spread = () => {
    const [a, b] = [...fingers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };

  canvas.addEventListener('pointerdown', e => {
    canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  });
  canvas.addEventListener('pointermove', e => {
    const last = fingers.get(e.pointerId);
    if (!last) return;
    const pinching = fingers.size === 2;
    const before = pinching && spread();
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    // A foto anda junto com o dedo, então o quadrado anda ao contrário sobre ela
    const scale = cropSide(crop) / canvas.clientWidth / fingers.size;
    adjust({
      dx: (last.x - e.clientX) * scale,
      dy: (last.y - e.clientY) * scale,
      zoom: pinching ? crop.zoom * (spread() / before) : crop.zoom,
    });
  });
  ['pointerup', 'pointercancel'].forEach(type => canvas.addEventListener(type, e => fingers.delete(e.pointerId)));

  canvas.addEventListener('keydown', e => {
    const direction = KEYS[e.key];
    if (!direction) return;
    e.preventDefault();
    const step = cropSide(crop) * KEY_STEP;
    adjust({ dx: direction[0] * step, dy: direction[1] * step });
  });
  zoomInput.addEventListener('input', () => adjust({ zoom: Number(zoomInput.value) }));

  return {
    // Rejeita se o arquivo não for uma imagem que o navegador abre
    async load(file) {
      const url = URL.createObjectURL(file);
      try {
        const image = new Image();
        image.src = url;
        await image.decode();
        photo = workingCopy(image);
      } finally {
        URL.revokeObjectURL(url);
      }
      crop = startCrop(photo.width, photo.height);
      adjust({});
    },
    toJpeg: () => new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.85)),
  };
}
