import { describe, it, expect } from '@jest/globals';
import { MAX_ZOOM, adjustCrop, cropSide, startCrop } from '../../src/domain/photoCrop.js';

const inside = crop => {
  const half = cropSide(crop) / 2;
  return crop.x - half >= 0 && crop.y - half >= 0 && crop.x + half <= crop.width && crop.y + half <= crop.height;
};

describe('quadrado da foto no círculo', () => {
  it('starts with the largest square, in the middle', () => {
    const crop = startCrop(400, 300);
    expect(cropSide(crop)).toBe(300);
    expect([crop.x, crop.y]).toEqual([200, 150]);
  });

  it('never leaves the photo, however far it is dragged or zoomed', () => {
    const start = startCrop(400, 300);
    [{ dx: 999 }, { dx: -999, dy: -999 }, { zoom: 3, dx: 999, dy: 999 }, { zoom: 99 }, { zoom: 0 }].forEach(change => {
      expect(inside(adjustCrop(start, change))).toBe(true);
    });
    expect(adjustCrop(start, { zoom: 99 }).zoom).toBe(MAX_ZOOM);
    // Aproximado no canto e afastado de novo: volta para dentro
    expect(inside(adjustCrop(adjustCrop(start, { zoom: 4, dx: 999, dy: 999 }), { zoom: 1 }))).toBe(true);
  });

  it('zooming keeps what is in the middle', () => {
    const { x, y } = adjustCrop(startCrop(400, 300), { zoom: 2 });
    expect([x, y]).toEqual([200, 150]);
  });
});
