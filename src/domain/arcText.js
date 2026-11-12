// Texto em arco (efeito do clleancode, repasse da etapa 6): os nomes da Roleta acompanham a borda
// e ficam sempre de pé. Ângulos do canvas: 0 = direita, crescendo no sentido horário (y para baixo).
// Na metade de cima, ler da esquerda para a direita é andar no sentido horário; na de baixo, no
// anti-horário, e a letra gira meia volta a menos para não ficar de cabeça para baixo.
export function arcLetters(widths, { centerAngle, radius }) {
  const bottom = Math.sin(centerAngle) > 1e-9;
  const dir = bottom ? -1 : 1;
  const total = widths.reduce((sum, w) => sum + w, 0) / radius;
  let along = -total / 2;
  return widths.map(w => {
    const half = w / radius / 2;
    const angle = centerAngle + dir * (along + half);
    along += w / radius;
    return { angle, rotation: angle + dir * (Math.PI / 2) };
  });
}
