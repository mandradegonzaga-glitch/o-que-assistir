// Sugestões de títulos enquanto se digita (pedido do usuário em 2026-11-12): busca do Início e
// Roleta. Caixa de combinação acessível: setas escolhem, Enter abre a escolhida (sem escolhida,
// o Enter segue para a ação do campo, ex.: a busca completa), Esc fecha. Pesquisa 300 ms depois da
// última tecla, a partir da 2ª letra; uma resposta atrasada não troca a lista de uma busca nova.
import { MEDIA_KIND } from '../domain/mediaItem.js';
import { isAbortError, latestSignal } from '../api/tmdb.js';
import { SUGGESTION_MIN_CHARS, titleSuggestions } from '../domain/titleSuggestions.js';
import { debounce } from '../utils/debounce.js';
import { escapeHtml } from '../utils/escapeHtml.js';
import { joinMeta } from '../utils/format.js';
import { posterImg } from './icons.js';

const WAIT_MS = 300;
let count = 0;

// search(query, signal) devolve { results, type } (resposta do TMDB e o tipo pesquisado)
export function bindTitleSuggest(input, { search, onPick }) {
  const id = `title-suggest-${++count}`;
  const box = document.createElement('div');
  box.id = id;
  box.className = 'suggestions-box title-suggest';
  box.setAttribute('role', 'listbox');
  box.setAttribute('aria-label', 'Sugestões de títulos');
  box.hidden = true;
  input.after(box);
  input.parentElement.classList.add('has-suggestions');
  Object.entries({ role: 'combobox', 'aria-autocomplete': 'list', 'aria-expanded': 'false', 'aria-controls': id, autocomplete: 'off' })
    .forEach(([name, value]) => input.setAttribute(name, value));

  let items = [];
  let active = -1;

  const optionId = i => `${id}-${i}`;

  function close() {
    box.hidden = true;
    items = [];
    active = -1;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
  }

  function render(list) {
    items = list;
    active = -1;
    box.innerHTML = list.map((s, i) => `
      <div class="suggestion-item title-suggest__item" role="option" id="${optionId(i)}" aria-selected="false" data-i="${i}">
        ${posterImg(s.poster, { cls: 'title-suggest__poster' })}
        <span class="title-suggest__text"><span class="title-suggest__name">${escapeHtml(s.name)}</span>
        <span class="title-suggest__meta">${escapeHtml(joinMeta([s.year, MEDIA_KIND[s.type]?.one]))}</span></span>
      </div>`).join('');
    box.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    input.removeAttribute('aria-activedescendant');
  }

  function setActive(i) {
    box.querySelector(`#${optionId(active)}`)?.setAttribute('aria-selected', 'false');
    active = i;
    const option = box.querySelector(`#${optionId(i)}`);
    option.setAttribute('aria-selected', 'true');
    option.scrollIntoView({ block: 'nearest' });
    input.setAttribute('aria-activedescendant', option.id);
  }

  function choose(i) {
    const item = items[i];
    cancel();
    onPick(item);
  }

  const lookUp = debounce(async query => {
    try {
      const { results, type } = await search(query, latestSignal(id));
      if (input.value.trim() !== query) return; // a pessoa já digitou outra coisa
      const list = titleSuggestions(results, type);
      if (list.length) render(list);
      else close();
    } catch (e) {
      if (!isAbortError(e)) console.error('Erro nas sugestões de títulos:', e);
    }
  }, WAIT_MS);

  // Fecha e descarta uma pesquisa que ainda estava a caminho
  function cancel() {
    lookUp.cancel();
    latestSignal(id);
    close();
  }

  input.addEventListener('input', () => {
    const query = input.value.trim();
    if (query.length < SUGGESTION_MIN_CHARS) cancel();
    else lookUp(query);
  });

  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      if (active < 0) {
        cancel(); // a ação do campo (busca completa, pôr o nome digitado) segue
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      choose(active);
      return;
    }
    if (box.hidden) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setActive((active + step + items.length) % items.length);
    } else if (e.key === 'Escape') {
      e.stopPropagation(); // fecha só a lista, não a tela de trás
      cancel();
    }
  });

  // Tocar numa sugestão não tira o foco do campo (o blur fecharia a lista antes do clique)
  box.addEventListener('pointerdown', e => e.preventDefault());
  box.addEventListener('click', e => {
    const option = e.target.closest('[role="option"]');
    if (option) choose(Number(option.dataset.i));
  });
  input.addEventListener('blur', close);
}
