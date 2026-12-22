// Abas dentro de uma janela (perfil e perfil do amigo): mostra o painel da aba e leva o traço até ela
import { registerActions } from './actions.js';
import { slideNavUnderline } from './navigation.js';

export function selectSheetTab(selectedTab) {
  const bar = selectedTab.closest('[role="tablist"]');
  bar.querySelectorAll('[role="tab"]').forEach(tab => {
    const selected = tab === selectedTab;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
    document.getElementById(tab.getAttribute('aria-controls')).hidden = !selected;
  });
  slideNavUnderline(bar);
}

registerActions({
  click: {
    selectSheetTab,
  },
});
