// O quadrado da foto que aparece no círculo do avatar, em pixels da foto: o centro (x, y) e o
// quanto se aproximou (zoom 1 = o maior quadrado que cabe). Nunca sai da foto.
export const MAX_ZOOM = 4;

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

export const cropSide = ({ width, height, zoom }) => Math.min(width, height) / zoom;

export const startCrop = (width, height) => ({ width, height, zoom: 1, x: width / 2, y: height / 2 });

// dx, dy: quanto o quadrado anda sobre a foto
export function adjustCrop(crop, { dx = 0, dy = 0, zoom = crop.zoom }) {
  const next = { ...crop, zoom: clamp(zoom, 1, MAX_ZOOM) };
  const half = cropSide(next) / 2;
  next.x = clamp(crop.x + dx, half, crop.width - half);
  next.y = clamp(crop.y + dy, half, crop.height - half);
  return next;
}
