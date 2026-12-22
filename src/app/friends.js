// Amigos e convites de Match dentro do app. Exige conta e as tabelas de database/friends.sql:
// sem elas, as seções ficam ocultas e o Match por link continua funcionando.
import {
  supabaseAcceptFriend, supabaseDeleteMatchInvite, supabaseDeleteTitleShare, supabaseFindUser, supabaseListFriends,
  supabaseListMatchInvites, supabaseListTitleShares, supabaseRemoveFriend, supabaseRequestFriend, supabaseSendMatchInvite, supabaseSendTitleShare,
  supabaseUpdateProfile, subscribeInbox,
} from '../api/supabase.js';
import { diffInbox, inboxSnapshot, summarizeNews } from '../domain/inbox.js';
import { displayName } from '../domain/profileName.js';
import { shareRow, titleKind } from '../domain/titleShare.js';
import { isAccount, session, state } from '../state/appState.js';
import { isPendingRemoval, scheduleUndoable, showToast } from '../ui/feedback.js';
import { confirmDialog, openModal } from '../ui/modals.js';
import { notifyDevice, renderDeviceNotify } from './notifications.js';
import { recordSocial, trackChallenge } from './progress.js';
import { carregarDetalhes } from './titleModal.js';
import { on } from '../state/events.js';
import { appLink, setUrlParams, shareLink } from '../ui/share.js';
import { registerActions } from '../ui/actions.js';
import { parseInvitePayload } from '../domain/match.js';
import { posterEl } from '../ui/icons.js';
import { ph } from '../ui/phosphor.js';

const FRIEND_PARAM = 'amigo';

let friends = [];
let available = false;
let shares = [];
let sharesAvailable = false; // title_shares.sql pode ainda não ter sido rodado
let invites = [];
let lastSnapshot = null; // a caixa na última leitura: o que aparecer de novo vira aviso
let stopInbox = null;
let watchedUser = null;
const INBOX_POLL_MS = 120000;

const accepted = () => friends.filter(f => f.status === 'accepted');
export const findFriend = id => friends.find(f => f.other_id === id);

function button(label, action, id, className = 'btn-clear-small') {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = className;
  el.textContent = label;
  el.dataset.action = action;
  el.dataset.arg = id;
  return el;
}

function initialAvatar(friend) {
  const avatar = document.createElement('span');
  avatar.className = 'avatar';
  avatar.setAttribute('aria-hidden', 'true');
  avatar.textContent = displayName(friend).charAt(0).toUpperCase();
  return avatar;
}

// Amigo num círculo com o nome embaixo: um toque faz a ação (ver o perfil, enviar um título).
// O selo de "enviado" só aparece quando o botão fica aria-disabled (CSS).
function friendCircle(friend, action, label) {
  const el = button('', action, friend.other_id, 'friend-circle');
  el.setAttribute('aria-label', label);
  const name = document.createElement('span');
  name.className = 'friend-circle__name';
  name.textContent = displayName(friend);
  const avatar = initialAvatar(friend);
  avatar.insertAdjacentHTML('beforeend', `<span class="friend-circle__sent">${ph('check', { weight: 'bold' })}</span>`);
  el.append(avatar, name);
  return el;
}

// O "+" que abre a fileira dos amigos
function inviteCircle() {
  const el = button('', 'friendInvite', '', 'friend-circle');
  el.innerHTML = `<span class="avatar" aria-hidden="true">${ph('plus', { weight: 'bold' })}</span><span class="friend-circle__name">Convidar</span>`;
  return el;
}

function inListItem(child) {
  const item = document.createElement('li');
  item.append(child);
  return item;
}

function friendRow(friend, ...actions) {
  const row = document.createElement('li');
  row.className = 'friend-row';
  const avatar = initialAvatar(friend);
  const name = document.createElement('span');
  name.className = 'friend-row__name';
  name.textContent = displayName(friend);
  const handle = document.createElement('small');
  handle.textContent = `@${friend.username}`;
  name.append(handle);
  row.append(avatar, name, ...actions);
  return row;
}

function renderList(id, items) {
  const list = document.getElementById(id);
  list.replaceChildren(...items);
  list.closest('[data-friends-group]').hidden = items.length === 0;
}

function renderFriends() {
  const account = isAccount();
  document.getElementById('friends-guest').hidden = account;
  document.getElementById('friends-unavailable').hidden = !account || available;
  document.getElementById('friends-content').hidden = !account || !available;

  const received = friends.filter(f => f.status === 'pending' && f.direction === 'received');
  renderBadge(received.length);

  if (account && available) {
    document.getElementById('my-username').textContent = session.userProfile?.username ? `@${session.userProfile.username}` : '';

    document.getElementById('friends-share').checked = session.userProfile?.share_with_friends !== false;
    renderDeviceNotify();

    renderList('friends-received', received
      .map(f => friendRow(f, button('Aceitar', 'friendAccept', f.friendship_id, 'btn-main friend-action'), button('Recusar', 'friendRemove', f.friendship_id))));
    renderList('friends-sent', friends.filter(f => f.status === 'pending' && f.direction === 'sent')
      .map(f => friendRow(f, button('Cancelar', 'friendRemove', f.friendship_id))));
    const circles = accepted().map(f => friendCircle(f, 'friendOpen', `Ver perfil de ${displayName(f)}`));
    renderList('friends-list', (circles.length ? [inviteCircle(), ...circles] : []).map(inListItem));
    document.getElementById('friends-empty').hidden = accepted().length > 0;
  }

  renderFriendTargets();
}

function renderBadge(requests, shareCount = visibleShares().length) {
  const total = requests + shareCount;
  const parts = [
    requests ? `${requests} ${requests === 1 ? 'pedido de amizade' : 'pedidos de amizade'}` : '',
    shareCount ? `${shareCount} ${shareCount === 1 ? 'indicação' : 'indicações'}` : '',
  ].filter(Boolean);
  const badge = document.getElementById('friends-badge');
  badge.textContent = total;
  badge.hidden = total === 0;
  // O número sozinho não diz nada a quem ouve: o nome do botão leva o que está esperando
  document.getElementById('btn-friends').setAttribute('aria-label', parts.length ? `Amigos: ${parts.join(' e ')}` : 'Amigos');
}

// "Enviar para" nas telas de convite e de resultado do Match, e no compartilhar do título
function renderFriendTargets() {
  document.querySelectorAll('[data-friend-targets]').forEach(box => {
    const list = box.querySelector('.friend-targets');
    list.replaceChildren(...accepted().map(f => button(displayName(f), 'friendSendMatch', f.other_id, 'btn-outline friend-target')));
    box.hidden = !isAccount() || !available || accepted().length === 0;
  });

  const ready = isAccount() && available && sharesAvailable;
  const box = document.getElementById('share-friends');
  box.querySelector('.friend-circles').replaceChildren(...accepted().map(f => friendCircle(f, 'friendSendTitle', `Enviar para ${displayName(f)}`)));
  box.hidden = !ready || accepted().length === 0;
  const hint = document.getElementById('share-friends-hint');
  hint.hidden = ready && accepted().length > 0;
  if (!isAccount()) hint.textContent = 'Com uma conta, você também envia para amigos aqui do app.';
  else if (!ready) hint.textContent = 'Envio para amigos indisponível no momento.';
  else hint.textContent = 'Adicione amigos para enviar títulos para eles aqui do app.';
}

function openFriends() {
  openModal('modal-friends');
  refreshFriends();
}

async function toggleShareWithFriends(input) {
  const share = input.checked;
  const result = await supabaseUpdateProfile(session.currentUserId, { share_with_friends: share });
  if (!result.success) {
    input.checked = !share;
    showToast('Não foi possível salvar. Tente de novo.', 'error');
    return;
  }
  session.userProfile = { ...session.userProfile, share_with_friends: share };
  showToast(share ? 'Seus amigos voltam a ver sua atividade.' : 'Sua atividade está oculta para os amigos.');
}

// Uma atualização por vez: chamadas no meio de outra pedem mais uma rodada no fim
let running = null;
let queued = false;
on('session:started', ({ kind }) => kind === 'account' && refreshFriends());
// Sem conta: para de ouvir a caixa de entrada e limpa amigos, convites e indicações da tela
on('session:ended', () => refreshFriends());

export function refreshFriends() {
  if (running) {
    queued = true;
    return running;
  }
  running = loadFriends().finally(() => {
    running = null;
    if (queued) {
      queued = false;
      refreshFriends();
    }
  });
  return running;
}

async function loadFriends() {
  if (!isAccount()) {
    friends = [];
    available = false;
    shares = [];
    sharesAvailable = false;
    invites = [];
    lastSnapshot = null;
    stopWatching();
    renderFriends();
    renderShares();
    renderInbox([]);
    return;
  }
  const [result, shareResult] = await Promise.all([supabaseListFriends(session.currentUserId), supabaseListTitleShares()]);
  available = result.success;
  friends = result.friends || [];
  sharesAvailable = shareResult.success;
  shares = shareResult.shares || [];
  renderFriends();
  renderShares();
  if (available) recordSocial('friends', accepted().length);
  await refreshInbox();
  if (available) {
    announce();
    watchInbox();
  }
}

// O que chegou desde a última leitura: um aviso dentro do app e, com o app em segundo plano, no aparelho
function announce() {
  const snapshot = inboxSnapshot({ friends, shares, invites });
  const text = summarizeNews(diffInbox(lastSnapshot, snapshot));
  lastSnapshot = snapshot;
  if (!text) return;
  showToast(text);
  notifyDevice(text);
}

let refreshTimer;
function scheduleRefresh() {
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(refreshFriends, 400); // várias mudanças juntas viram uma leitura só
}

function watchInbox() {
  if (stopInbox && watchedUser === session.currentUserId) return;
  stopWatching();
  watchedUser = session.currentUserId;
  stopInbox = subscribeInbox(watchedUser, scheduleRefresh);
}

function stopWatching() {
  stopInbox?.();
  stopInbox = null;
  watchedUser = null;
}

// Sem o SQL do tempo real (ou com a conexão caindo), as novidades aparecem ao voltar para o app
// e numa conferência a cada 2 minutos
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && isAccount() && available) refreshFriends();
});
// Aba escondida não consulta: ao voltar, o visibilitychange acima já atualiza
setInterval(() => {
  if (!document.hidden && isAccount() && available) refreshFriends();
}, INBOX_POLL_MS);

// Indicações recebidas: pôster, quem mandou, abrir e apagar
function shareItem(item) {
  const row = document.createElement('li');
  row.className = 'share-row';
  const image = posterEl(item.poster_path, { cls: 'share-row__poster' });
  const name = document.createElement('span');
  name.className = 'friend-row__name';
  name.textContent = item.title;
  const from = document.createElement('small');
  from.textContent = `Indicado por ${item.from_name}`;
  name.append(from);
  const open = button('Abrir', 'friendShareOpen', item.id, 'btn-outline friend-action');
  open.setAttribute('aria-label', `Abrir ${item.title}`);
  const remove = button('Apagar', 'friendShareDelete', item.id);
  remove.setAttribute('aria-label', `Apagar indicação de ${item.title}`);
  const actions = document.createElement('span');
  actions.className = 'share-row__actions';
  actions.append(open, remove);
  row.append(image, name, actions);
  return row;
}

const visibleShares = () => shares.filter(s => !isPendingRemoval(`share:${s.id}`));

function renderShares() {
  const visible = visibleShares();
  renderList('title-shares', visible.map(shareItem));
  renderBadge(friends.filter(f => f.status === 'pending' && f.direction === 'received').length, visible.length);
}

// Depois de tirar um item da caixa, o foco vai para o próximo, ou para o título da seção
function focusAfterShares() {
  const next = document.querySelector('#title-shares [data-action="friendShareOpen"]');
  if (next) return next;
  const heading = document.getElementById('title-shares-heading');
  return heading.closest('[hidden]') ? document.querySelector('#modal-friends [role="dialog"]') : heading;
}

async function friendSendTitle(el) {
  const friendId = el.dataset.arg;
  const friend = findFriend(friendId);
  const movie = state.currentMovie;
  const row = movie && shareRow(movie, titleKind(movie, state.type));
  // aria-disabled em vez de disabled: o botão continua com o foco depois de enviar
  if (!row || !friend || el.getAttribute('aria-disabled') === 'true') return;
  el.setAttribute('aria-disabled', 'true');
  const result = await supabaseSendTitleShare(session.currentUserId, friendId, row);
  if (result.success || result.duplicate) {
    el.setAttribute('aria-label', `Enviado para ${displayName(friend)}`);
    showToast(result.success ? `Enviado para ${displayName(friend)}` : `${displayName(friend)} já recebeu este título.`);
    if (result.success) {
      recordSocial('sharesSent');
      trackChallenge('shared');
    }
    return;
  }
  el.removeAttribute('aria-disabled');
  showToast('Não foi possível enviar. Tente de novo.', 'error');
}

// Abrir tira da caixa: o título abre por cima da lista (fechar volta para ela),
// e de lá a pessoa salva na lista dela se quiser
async function friendShareOpen(id) {
  const item = shares.find(s => s.id === id);
  if (!item) return;
  shares = shares.filter(s => s.id !== id);
  renderShares();
  focusAfterShares()?.focus(); // o botão clicado sumiu: o modal do título devolve o foco para cá
  supabaseDeleteTitleShare(id);
  await carregarDetalhes(item.tmdb_id, item.media_type);
}

// Apagar tem "Desfazer" (e Ctrl+Z), como as outras remoções do app
function friendShareDelete(id) {
  const item = shares.find(s => s.id === id);
  if (!item) return;
  scheduleUndoable({
    message: `Indicação de ${item.title} apagada.`,
    hide: `share:${id}`,
    apply: () => {
      const hadFocus = document.getElementById('title-shares').contains(document.activeElement);
      renderShares();
      return hadFocus;
    },
    undo: (refocus) => {
      renderShares();
      if (refocus) document.querySelector(`#title-shares [data-action="friendShareOpen"][data-arg="${CSS.escape(id)}"]`)?.focus();
    },
    commit: async () => {
      const result = await supabaseDeleteTitleShare(id);
      if (result.success) shares = shares.filter(s => s.id !== id);
      else showToast('Não foi possível apagar a indicação. Tente de novo.', 'error');
    },
    after: renderShares,
    focusAfter: focusAfterShares,
  });
}

async function friendAdd() {
  const input = document.getElementById('friend-username');
  const username = input.value.trim().replace(/^@/, '');
  if (!username) return;
  if (await requestFriendship(username)) input.value = '';
}

async function requestFriendship(username) {
  const found = await supabaseFindUser(username);
  if (!found.success) {
    showToast('Não foi possível buscar agora. Tente de novo.', 'error');
    return false;
  }
  if (!found.user) {
    showToast('Nenhuma conta com esse usuário. Confira como a pessoa escreve.', 'error');
    return false;
  }

  const result = await supabaseRequestFriend(session.currentUserId, found.user.id);
  let sent = false;
  if (result.duplicate) {
    showToast('Vocês já têm um pedido ou amizade.', 'warning');
  } else if (!result.success) {
    showToast('Não foi possível enviar o pedido. Tente de novo.', 'error');
  } else {
    sent = true;
    showToast(`Pedido enviado para ${displayName(found.user)}`);
  }
  await refreshFriends();
  return sent;
}

async function friendAccept(id) {
  const result = await supabaseAcceptFriend(id);
  showToast(result.success ? 'Amizade aceita' : 'Não foi possível aceitar. Tente de novo.', result.success ? 'success' : 'error');
  await refreshFriends();
}

export async function friendRemove(id) {
  const result = await supabaseRemoveFriend(id);
  if (!result.success) showToast('Não foi possível concluir. Tente de novo.', 'error');
  await refreshFriends();
}

// Link que já chega com o usuário preenchido: é a forma mais fácil de adicionar alguém
function friendInvite() {
  const username = session.userProfile?.username;
  if (!username) return;
  const url = appLink(FRIEND_PARAM, username);
  shareLink(url, 'Vamos ser amigos no O Que Assistir? Assim dá para ver o que cada um assistiu e fazer Match.');
}

// Chamado com a sessão pronta (main.js): quem abriu o link confirma e pronto
export async function openFriendLinkFromUrl() {
  const username = new URLSearchParams(location.search).get(FRIEND_PARAM);
  if (!username) return;
  if (!session.currentUser) return; // a sessão ainda não começou: main.js chama de novo

  setUrlParams({ [FRIEND_PARAM]: null });
  openFriends();
  if (!isAccount()) {
    showToast('Crie uma conta para adicionar amigos.', 'warning');
    return;
  }

  const clean = username.trim().replace(/^@/, '');
  if (clean === session.userProfile?.username) {
    showToast('Este é o seu próprio link. Envie para um amigo');
    return;
  }
  const ok = await confirmDialog({
    title: 'Adicionar amigo',
    message: `Enviar pedido de amizade para @${clean}?`,
    confirmLabel: 'Enviar pedido',
  });
  if (ok) await requestFriendship(clean);
}

export async function sendInviteToFriend(friendId, code) {
  const friend = findFriend(friendId);
  const result = await supabaseSendMatchInvite(session.currentUserId, friendId, code);
  showToast(result.success ? `Enviado para ${friend ? displayName(friend) : 'seu amigo'}` : 'Não foi possível enviar. Tente pelo link.', result.success ? 'success' : 'error');
}

function renderInbox(invites) {
  const box = document.getElementById('match-inbox');
  box.hidden = invites.length === 0;
  document.getElementById('match-inbox-list').replaceChildren(...invites.map(invite => {
    const item = document.createElement('li');
    item.className = 'friend-row';
    const text = document.createElement('span');
    text.className = 'friend-row__name';
    text.textContent = parseInvitePayload(invite.payload).live ? `${invite.from_name} · ao vivo` : invite.from_name;
    const open = button('Abrir', 'matchInboxOpen', invite.id);
    open.dataset.payload = invite.payload;
    item.append(text, open, button('Apagar', 'matchInboxDelete', invite.id));
    return item;
  }));
}

async function refreshInbox() {
  if (!isAccount() || !available) {
    renderInbox([]);
    return;
  }
  const result = await supabaseListMatchInvites();
  invites = result.success ? result.invites : [];
  renderInbox(invites);
}

async function matchInboxOpen(el) {
  await supabaseDeleteMatchInvite(el.dataset.arg);
  const { param, code } = parseInvitePayload(el.dataset.payload);
  location.href = appLink(param, code);
}

async function matchInboxDelete(id) {
  await supabaseDeleteMatchInvite(id);
  await refreshInbox();
}

registerActions({
  click: {
    friendAccept: el => friendAccept(el.dataset.arg),
    friendAdd,
    friendRemove: el => friendRemove(el.dataset.arg),
    friendSendTitle,
    friendShareDelete: el => friendShareDelete(el.dataset.arg),
    friendShareOpen: el => friendShareOpen(el.dataset.arg),
    friendInvite,
    openFriends,
    matchInboxDelete: el => matchInboxDelete(el.dataset.arg),
    matchInboxOpen,
  },
  change: {
    toggleShareWithFriends,
  },
  enter: {
    friendAdd,
  },
});
