import { describe, it, expect } from '@jest/globals';
import { arcLetters } from '../../src/domain/arcText.js';

// Nomes da Roleta acompanhando a borda (texto em arco do clleancode), sempre de pé.
// Ângulos do canvas: 0 = direita, crescendo no sentido horário (y para baixo).
describe('arcLetters', () => {
  const close = (a, b) => expect(a).toBeCloseTo(b, 5);

  it('on top: left to right is clockwise, letters upright', () => {
    const [a, b] = arcLetters([10, 10], { centerAngle: -Math.PI / 2, radius: 100 });
    close(a.angle, -Math.PI / 2 - 0.05);
    close(b.angle, -Math.PI / 2 + 0.05);
    close(a.rotation, -0.05); // de pé: perto de zero
    close(b.rotation, 0.05);
  });

  it('at the bottom: left to right is counterclockwise, still upright (not upside down)', () => {
    const [a, b] = arcLetters([10, 10], { centerAngle: Math.PI / 2, radius: 100 });
    close(a.angle, Math.PI / 2 + 0.05); // à esquerda do ponto mais baixo
    close(b.angle, Math.PI / 2 - 0.05);
    close(a.rotation, 0.05);
    close(b.rotation, -0.05);
  });

  it('a whole turn more is the same place', () => {
    const top = arcLetters([10], { centerAngle: -Math.PI / 2, radius: 100 });
    const turned = arcLetters([10], { centerAngle: -Math.PI / 2 + 4 * Math.PI, radius: 100 });
    expect(Math.sin(turned[0].rotation)).toBeCloseTo(Math.sin(top[0].rotation), 5);
    expect(Math.cos(turned[0].rotation)).toBeCloseTo(Math.cos(top[0].rotation), 5);
  });
});
