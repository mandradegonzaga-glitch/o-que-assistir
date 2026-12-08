// A primeira fatia começa no topo (sob o ponteiro) e as seguintes vêm em sentido horário.
// Girar R graus leva o ângulo θ para θ + R, então o centro da fatia para no topo com R = 360·voltas − centro.
export function computeSpinRotation(winnerIndex, itemCount, spins) {
  const sliceAngle = 360 / itemCount;
  const center = (winnerIndex + 0.5) * sliceAngle;
  return Math.trunc(spins) * 360 - center;
}

// Tom de cada fatia (0 e 1 alternados; 2 só na última de uma roda ímpar, que encostaria na primeira
// com o mesmo tom): as vizinhas sempre se distinguem, sem cor (a cor fica para a vencedora)
export function sliceTone(index, count) {
  if (count % 2 === 1 && index === count - 1) return 2;
  return index % 2;
}
