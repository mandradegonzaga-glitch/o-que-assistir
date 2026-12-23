import { describe, it, expect } from '@jest/globals';
import { drawnAvatar, parseAvatar, photoAvatar } from '../../src/domain/avatar.js';
import { PARTS, avatarSvg, completeLook, randomLook } from '../../src/ui/avatarDrawing.js';

const DEFAULT_LOOK = completeLook({});
const ID = '00000000-0000-4000-8000-00000000000a';

describe('avatar guardado no perfil', () => {
  it('photo and drawing survive the round trip', () => {
    expect(parseAvatar(photoAvatar(`${ID}/${ID}.jpg`))).toEqual({ path: `${ID}/${ID}.jpg` });
    expect(parseAvatar(drawnAvatar(DEFAULT_LOOK))).toEqual({ look: DEFAULT_LOOK });
  });

  it('nothing chosen, or something it does not know: null', () => {
    [null, undefined, '', 'https://x.dev/a.jpg', 'photo:https://x.dev/a.jpg', 'photo:../outro/a.jpg'].forEach(text => {
      expect(parseAvatar(text)).toBeNull();
    });
  });

  it('fits the column limit (database/avatars.sql) with any choice', () => {
    const longest = Object.fromEntries(Object.entries(PARTS).map(([key, { options }]) => [key, Object.keys(options).sort((a, b) => b.length - a.length)[0]]));
    expect(drawnAvatar(longest).length).toBeLessThanOrEqual(300);
  });
});

describe('desenho do avatar', () => {
  it('every option changes the drawing', () => {
    Object.entries(PARTS).forEach(([key, { options }]) => {
      const drawings = Object.keys(options).map(id => avatarSvg({ ...DEFAULT_LOOK, hat: 'none', beard: 'mustache', [key]: id }));
      expect(new Set(drawings).size).toBe(Object.keys(options).length);
      drawings.forEach(svg => expect(svg).not.toMatch(/undefined|NaN/));
    });
  });

  it('a piece this version does not have falls back to the default, and never reaches the page', () => {
    expect(avatarSvg({ ...DEFAULT_LOOK, hair: '"><script>' })).toBe(avatarSvg(DEFAULT_LOOK));
    expect(avatarSvg({ ...DEFAULT_LOOK, hair: 'constructor' })).toBe(avatarSvg(DEFAULT_LOOK));
    expect(avatarSvg({})).toBe(avatarSvg(DEFAULT_LOOK));
  });

  it('a random look only uses pieces that exist', () => {
    Object.entries(randomLook()).forEach(([key, id]) => expect(Object.keys(PARTS[key].options)).toContain(id));
  });
});
