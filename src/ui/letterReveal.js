// Letras que surgem uma a uma (efeito do clleancode, repasse da etapa 6): cada letra sobe 16 px e
// aparece, 15 ms depois da anterior e no máximo 1,2 s no total (números do site). As palavras não
// se partem no meio. Quem usa leitor de tela ouve o nome inteiro, uma vez. A animação é do CSS
// (.letter); com "reduzir movimento", aparece direto.
import { escapeHtml } from '../utils/escapeHtml.js';

const STEP_MS = 15;
const TOTAL_MS = 1200;

export function lettersHtml(text) {
  const words = text.split(/\s+/).filter(Boolean);
  const letters = words.join('').length;
  const step = Math.min(STEP_MS, TOTAL_MS / Math.max(letters, 1));
  let i = 0;
  const html = words.map(word => `<span class="letter-word">${[...word]
    .map(char => `<span class="letter" style="--d:${Math.round(i++ * step)}ms">${escapeHtml(char)}</span>`).join('')}</span>`).join(' ');
  return `<span class="sr-only">${escapeHtml(text)}</span><span aria-hidden="true">${html}</span>`;
}
