// Os desenhos do avatar, medidos nos pixels: o que só se vê olhando (src/ui/avatarDrawing.js)
import { test, expect } from './support/app.js';

const SIDE = 360; // 3 pixels por unidade do desenho (120 x 120)

test.beforeEach(async ({ page }) => {
  await page.goto('/manifest.json'); // só a origem: o módulo do desenho não precisa do app
  await page.evaluate(async side => {
    const { PARTS, avatarSvg } = await import('/src/ui/avatarDrawing.js');
    window.PARTS = PARTS;
    window.pixels = async look => {
      const image = new Image();
      image.src = `data:image/svg+xml,${encodeURIComponent(avatarSvg(look).replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" width="${side}" height="${side}" `))}`;
      await image.decode();
      const ctx = Object.assign(document.createElement('canvas'), { width: side, height: side }).getContext('2d', { willReadFrequently: true });
      ctx.drawImage(image, 0, 0);
      return ctx.getImageData(0, 0, side, side).data;
    };
  }, SIDE);
});

test('gola, cordão, listras e sorriso aparecem em qualquer cor', async ({ page }) => {
  const faded = await page.evaluate(async side => {
    // Trechos que atravessam só o detalhe, sem o contorno de fora: [x0, y0, x1, y1]
    const details = [
      [{ clothes: 'tee' }, 'clothesColor', [60, 96, 60, 110]],
      [{ clothes: 'hoodie' }, 'clothesColor', [50, 113, 70, 113]],
      [{ clothes: 'stripes' }, 'clothesColor', [40, 101, 40, 116]],
      [{ beard: 'full', mouth: 'smile' }, 'hairColor', [60, 74, 60, 84]],
    ];
    const found = [];
    for (const [piece, colorPart, [x0, y0, x1, y1]] of details) {
      for (const color of Object.keys(window.PARTS[colorPart].options)) {
        const data = await window.pixels({ ...piece, [colorPart]: color });
        const light = Array.from({ length: 60 }, (_, i) => {
          const x = Math.round((x0 + ((x1 - x0) * i) / 59) * 3);
          const y = Math.round((y0 + ((y1 - y0) * i) / 59) * 3);
          const at = (y * side + x) * 4;
          return data[at] * 0.3 + data[at + 1] * 0.6 + data[at + 2] * 0.1;
        });
        if (Math.max(...light) - Math.min(...light) < 40) found.push(`${Object.values(piece)[0]} ${color}`);
      }
    }
    return found;
  }, SIDE);
  expect(faded).toEqual([]);
});

test('todo cabelo continua inteiro embaixo de qualquer chapéu', async ({ page }) => {
  const broken = await page.evaluate(async side => {
    const { hair, hat, hairColor, background } = window.PARTS;
    const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
    const [hairRgb, backRgb] = [hairColor.options.green.value, background.options.cream.value].map(rgb);
    const found = [];
    for (const hatId of Object.keys(hat.options).filter(id => hat.options[id].covers)) {
      const look = { hat: hatId, hairColor: 'green', background: 'cream' };
      const bald = await window.pixels({ ...look, hair: 'none' });
      for (const hairId of Object.keys(hair.options).filter(id => id !== 'none')) {
        const data = await window.pixels({ ...look, hair: hairId });
        const is = (x, y, color) => color.every((value, i) => data[(y * side + x) * 4 + i] === value);
        let above = 0, below = 0, open = 0;
        for (let y = 0; y < side; y++) {
          for (let x = 0; x < side - 4; x++) {
            const at = (y * side + x) * 4;
            const differs = [0, 1, 2].some(i => data[at + i] !== bald[at + i]);
            if (differs && y < 32 * 3) above++;
            if (!is(x, y, hairRgb)) continue;
            if (y > 40 * 3) below++;
            // Cabelo encostado no fundo, sem contorno no meio: foi cortado
            if (is(x + 4, y, backRgb) || (x > 3 && is(x - 4, y, backRgb)) || (y > 3 && is(x, y - 4, backRgb))) open++;
          }
        }
        if (above) found.push(`${hairId} + ${hatId}: aparece por cima do chapéu`);
        if (below < 150) found.push(`${hairId} + ${hatId}: some`);
        if (open > 3) found.push(`${hairId} + ${hatId}: cortado`);
      }
    }
    return found;
  }, SIDE);
  expect(broken).toEqual([]);
});
