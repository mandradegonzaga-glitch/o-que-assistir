// Ponto de entrada: todos os módulos já foram avaliados quando este corpo roda,
// então a inicialização pode usar qualquer função ou constante sem risco de TDZ.
import { initActions } from './ui/actions.js';
// Partes do app que nenhum outro módulo importa: carregar já registra suas ações e escutas
import './app/avatarMaker.js';
import './app/battle.js';
import './app/blindSession.js';
import './app/friendProfile.js';
import './app/help.js';
import './app/homeRows.js';
import './app/libraryOverview.js';
import './app/listDraw.js';
import { initReactions } from './app/reactions.js';
import './app/ticket.js';
import { initDailyPicks } from './app/dailyPicks.js';
import { checkAuth, watchAuthChanges } from './app/auth.js';
import { offerLegacyImport, removeLegacyPasswords, showLegacyHint } from './app/legacyImport.js';
import { openFriendLinkFromUrl } from './app/friends.js';
import { openSharedListFromUrl } from './app/listShare.js';
import { initMatch, isMatchInvite, openMatchFromUrl } from './app/match.js';
import { initMyProviders } from './app/myProviders.js';
import { checkFirstVisit } from './app/onboarding.js';
import { playSplash } from './app/splash.js';
import { initPwa } from './app/pwa.js';
import { initRoulette } from './app/roulette.js';
import { initUrlState, openTitleFromUrl } from './app/urlSync.js';
import { initModalA11y } from './ui/modals.js';
import { hydrateIcons } from './ui/phosphor.js';
import { initChipFilters, refreshFilterPills } from './ui/chipFilters.js';
import { initHomeSearch } from './app/discover.js';
import { initHomeLists } from './app/homeLists.js';
import { initDrawsRow } from './app/sorteioHistory.js';
import { initFilters } from './app/filters.js';
import { initTilt } from './ui/tilt.js';
import { initAccessibility, initNavUnderline, initRovingGroups, initScrollButton, initYearInputs, setupInputWrappers } from './ui/navigation.js';
import { isAccount, session } from './state/appState.js';
import { on } from './state/events.js';

// O que o link pedia (título, amigo, lista) abre depois da sessão pronta: ao abrir (o convidado
// entra sozinho) e de novo ao entrar numa conta, com os dados dela
async function openLinksAfterEntering() {
  openTitleFromUrl();
  await openFriendLinkFromUrl();
  await openSharedListFromUrl();
  if (isAccount()) offerLegacyImport();
}

playSplash(); // primeiro de tudo: a abertura cobre o app enquanto ele se monta
hydrateIcons();
initActions();
initFilters();
initChipFilters();
initHomeSearch();
initPwa();
removeLegacyPasswords();
showLegacyHint();

(async () => {
  initYearInputs();
  initRovingGroups();
  await checkAuth();
  initModalA11y();
  initTilt();
  initAccessibility();
  initMyProviders(); // antes da URL: um link com filtro próprio vence a preferência
  initUrlState();
  refreshFilterPills(); // link com filtros: as pílulas já dizem o que vale
  initHomeLists(); // depois da URL: as fileiras já saem com os filtros do link
  initDrawsRow();
  setupInputWrappers();
  if (!isMatchInvite()) checkFirstVisit();
  initScrollButton();
  initNavUnderline();
  initRoulette();
  initMatch();
  initReactions();
  initDailyPicks();
  openMatchFromUrl();
  // Já entrou ao abrir: abre agora, com a URL lida. Quem entrar depois abre pelo aviso.
  if (session.currentUser) await openLinksAfterEntering();
  on('session:started', openLinksAfterEntering);
  watchAuthChanges();
})();
