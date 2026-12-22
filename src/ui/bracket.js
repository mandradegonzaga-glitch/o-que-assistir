// Chave de torneio da Cine-batalha (etapa 6 parte 2, 2026-12-21): os pôsteres em miniatura na base,
// quem vence sobe, quem perde apaga e o que ainda não se sabe fica com "?". É montada uma vez por
// batalha e atualizada no lugar: recriar a cada voto recomeçaria as linhas já desenhadas.
import { tmdbImage } from '../domain/mediaItem.js';

const THUMB_SIZE = 'w92';

const stageHtml = ({ label, duels }) => `
  <div class="bracket__stage">
    <span class="bracket__label">${label}</span>
    <div class="bracket__duels">${duels.map(({ slots }) => `
      <div class="bracket__duel">${slots.map(() => '<span class="bracket__cell"><span class="bracket__slot"></span></span>').join('')}</div>`).join('')}
    </div>
  </div>`;

// stages: bracketStages() (domain/battle.js)
export function mountBracket(el, stages) {
  el.innerHTML = stages.map(stageHtml).join('');
  const rows = [...el.querySelectorAll('.bracket__stage')];

  // Mostra o estado atual. Devolve a vaga que acabou de ser preenchida por um voto, se houve uma.
  function update(next) {
    let filled = null;
    next.forEach(({ duels }, s) => {
      rows[s].classList.toggle('is-active', duels.some(duel => duel.state === 'current'));
      const duelEls = rows[s].querySelectorAll('.bracket__duel');
      duels.forEach(({ state, slots }, d) => {
        duelEls[d].className = `bracket__duel is-${state}`;
        slots.forEach(({ item, result }, side) => {
          const cell = duelEls[d].children[side];
          const slot = cell.firstElementChild;
          cell.className = `bracket__cell${result ? ` is-${result}` : ''}`;
          const id = String(item?.id ?? '');
          if (slot.dataset.id === id) return;
          slot.dataset.id = id;
          slot.textContent = item ? '' : '?';
          if (!item) return;
          const img = document.createElement('img');
          img.src = tmdbImage(item.poster_path, THUMB_SIZE);
          img.alt = '';
          slot.append(img);
          filled = slot;
        });
      });
    });
    return filled;
  }

  update(stages);
  return { update };
}
