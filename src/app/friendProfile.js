// Perfil de um amigo: a compatibilidade dos dois e, em abas, o que têm em comum,
// o que o amigo já viu e o que quer ver. Um título aparece numa aba só.
import { supabaseGetFriendProfile } from '../api/supabase.js';
import { BADGE_DEFINITIONS } from '../domain/badges.js';
import { displayName, personOf } from '../domain/profileName.js';
import { reactionOf } from '../domain/reactions.js';
import { MATCH_MIN_TITLES, compareTastes, joinNames, splitCommon } from '../domain/tasteMatch.js';
import { session } from '../state/appState.js';
import { registerActions } from '../ui/actions.js';
import { avatarEl } from '../ui/avatar.js';
import { showToast } from '../ui/feedback.js';
import { posterEl, reactionImg } from '../ui/icons.js';
import { medalGrid } from '../ui/medals.js';
import { closeModal, confirmDialog, openModal } from '../ui/modals.js';
import { switchMode } from '../ui/navigation.js';
import { setPosterAmbient } from '../ui/posterAmbient.js';
import { selectSheetTab } from '../ui/sheetTabs.js';
import { formatCount, pluralize } from '../utils/format.js';
import { findFriend, friendRemove } from './friends.js';

let currentFriend = null;

function titleCard(item) {
  const card = document.createElement('button');
  card.type = 'button';
  card.className = 'friend-title';
  card.dataset.action = 'carregarDetalhes';
  card.dataset.id = item.tmdb_id;
  card.dataset.media = item.media_type;
  // Reação do amigo (database/reactions.sql): selo no pôster e no nome lido
  const reaction = reactionOf(item.reaction);
  card.setAttribute('aria-label', reaction ? `${item.title} · ${reaction.label}` : item.title);
  const poster = document.createElement('span');
  poster.className = 'friend-title__poster';
  poster.append(posterEl(item.poster_path));
  if (reaction) poster.insertAdjacentHTML('beforeend', reactionImg(reaction.id, { cls: 'title-reaction', size: 30 }));
  const name = document.createElement('span');
  name.textContent = item.title;
  card.append(poster, name);
  return card;
}

const fillGrid = (id, items) => document.getElementById(id).replaceChildren(...items.map(titleCard));

function fillCommon(id, items) {
  document.getElementById(`${id}-box`).hidden = items.length === 0;
  fillGrid(id, items);
}

// Só o que não está em "Em comum"; a nota diz onde foi parar o resto
function fillRest(id, { common, rest }, emptyText) {
  fillGrid(id, rest);
  const note = document.getElementById(`${id}-note`);
  const n = common.length;
  if (n === 0) note.textContent = rest.length === 0 ? emptyText : '';
  else note.textContent = `${rest.length ? 'Mais ' : ''}${formatCount(n)} ${pluralize(n, 'título está', 'títulos estão')} em “Em comum”.`;
  note.hidden = !note.textContent;
}

// As barras medem contra o gênero mais forte dos dois: contra 100% quase todas ficavam um pontinho
function genreRow({ name, mine, theirs }, strongest, friendName) {
  const row = document.createElement('li');
  row.className = 'duo-genre';
  row.innerHTML = `<span class="sr-only"></span>
    <span class="duo-genre__side" aria-hidden="true"><span class="duo-genre__value">${mine}%</span><span class="duo-genre__bar" style="--share:${mine / strongest}"></span></span>
    <span class="duo-genre__name" aria-hidden="true"></span>
    <span class="duo-genre__side duo-genre__side--friend" aria-hidden="true"><span class="duo-genre__bar" style="--share:${theirs / strongest}"></span><span class="duo-genre__value">${theirs}%</span></span>`;
  row.querySelector('.sr-only').textContent = `${name}: você ${mine}%, ${friendName} ${theirs}%`;
  row.querySelector('.duo-genre__name').textContent = name;
  return row;
}

function missingTitlesNote({ needMine, needTheirs }, name) {
  if (needMine && needTheirs) return `Vocês dois ainda assistiram poucos títulos. Com pelo menos ${MATCH_MIN_TITLES} cada um, aparece a compatibilidade.`;
  if (needMine) return `Marque pelo menos ${MATCH_MIN_TITLES} títulos como assistidos para ver a compatibilidade com ${name}.`;
  return `${name} ainda assistiu poucos títulos para comparar.`;
}

function differencesText({ shared, theirsMore, mineMore }, name) {
  const parts = [];
  if (shared.length) parts.push(`Os dois curtem ${joinNames(shared)}.`);
  if (theirsMore && mineMore) parts.push(`${name} assiste mais ${theirsMore}; você, mais ${mineMore}.`);
  else if (theirsMore) parts.push(`${name} assiste mais ${theirsMore} que você.`);
  else if (mineMore) parts.push(`Você assiste mais ${mineMore} que ${name}.`);
  return parts.join(' ');
}

// Você e o amigo lado a lado: quanto mais parecidos os gostos, mais juntos os círculos (--score).
// Sem porcentagem, só o amigo.
function renderFaces(friend, score) {
  const faces = document.getElementById('friend-faces');
  const people = score === null ? [friend] : [personOf(session.userProfile), friend];
  faces.style.setProperty('--score', score);
  faces.replaceChildren(...people.map(person => avatarEl(person, 'avatar--large')));
}

// Devolve a porcentagem, ou null sem dados para comparar. Nas frases, só o primeiro nome: o completo já
// está no alto
function renderCompatibility(fullName, history) {
  const name = fullName.split(' ')[0];
  const box = document.getElementById('friend-compat');
  // Servidor sem o SQL novo: o histórico do amigo chega sem gêneros, e a porcentagem sairia errada
  box.hidden = history.length > 0 && !history.some(item => 'genres' in item);
  if (box.hidden) return null;

  const result = compareTastes(session.user.history || [], history);
  const note = document.getElementById('friend-compat-note');
  document.getElementById('friend-compat-result').hidden = !result.ready;
  note.hidden = result.ready;
  if (!result.ready) {
    note.textContent = missingTitlesNote(result, name);
    return null;
  }
  document.getElementById('friend-compat-score').textContent = `${result.score}%`;
  document.getElementById('friend-compat-count').style.setProperty('--score', result.score);
  document.getElementById('friend-compat-label').textContent = result.label;
  const strongest = Math.max(...result.genres.flatMap(g => [g.mine, g.theirs]));
  document.getElementById('friend-compat-genres').replaceChildren(...result.genres.map(g => genreRow(g, strongest, name)));
  document.getElementById('friend-compat-text').textContent = differencesText(result, name);
  return result.score;
}

function summaryText({ history, watchlist, badges }) {
  return [
    [history.length, 'visto', 'vistos'],
    [watchlist.length, 'para ver', 'para ver'],
    [badges.length, 'conquista', 'conquistas'],
  ].filter(([n]) => n > 0).map(([n, one, many]) => `${formatCount(n)} ${pluralize(n, one, many)}`).join(', ');
}

async function friendOpen(friendId) {
  const result = await supabaseGetFriendProfile(friendId);
  if (!result.success || !result.profile) {
    showToast('Não foi possível abrir este perfil. Tente de novo.', 'error');
    return;
  }

  const { profile } = result;
  const name = displayName(profile);
  currentFriend = { name, friendshipId: findFriend(friendId)?.friendship_id };

  document.getElementById('friend-title').textContent = name;
  document.getElementById('friend-handle').textContent = `@${profile.username}`;
  document.getElementById('friend-summary').textContent = summaryText(profile);
  // Quem escolheu não compartilhar: o servidor nem envia os dados
  const hidden = Boolean(profile.private);
  document.getElementById('friend-private').hidden = !hidden;
  document.getElementById('friend-activity').hidden = hidden;

  renderFaces(personOf(profile), renderCompatibility(name, profile.history));

  const watched = splitCommon(session.user.history, profile.history);
  const wants = splitCommon(session.user.watchlist, profile.watchlist);
  fillCommon('friend-watched', watched.common);
  fillCommon('friend-common', wants.common);
  const together = [...watched.common, ...wants.common];
  document.getElementById('friend-together-empty').hidden = together.length > 0;
  fillRest('friend-history', watched, 'Ainda não marcou nada como assistido.');
  fillRest('friend-watchlist', wants, 'A lista está vazia.');
  setPosterAmbient(document.getElementById('friend-ambient'), [...together, ...profile.history, ...profile.watchlist].find(i => i.poster_path)?.poster_path);

  const earned = BADGE_DEFINITIONS.filter(b => profile.badges.includes(b.name));
  document.getElementById('friend-badges').replaceChildren(medalGrid(earned.map(badge => ({ badge, unlocked: true, current: badge.goal, goal: badge.goal }))));
  document.getElementById('friend-badges-box').hidden = earned.length === 0;

  openModal('modal-friend').scrollTop = 0; // a janela guardava a rolagem do perfil anterior
  selectSheetTab(document.getElementById(together.length || !profile.history.length ? 'friend-tab-together' : 'friend-tab-history'));
}

async function friendUnfriendCurrent() {
  const { name, friendshipId } = currentFriend;
  if (!friendshipId) return;
  const ok = await confirmDialog({
    title: 'Remover amizade',
    message: `Remover ${name} dos seus amigos?`,
    confirmLabel: 'Remover',
    danger: true,
  });
  if (!ok) return;
  await friendRemove(friendshipId);
  closeModal('modal-friend');
}

function friendMatchCurrent() {
  closeModal('modal-friend');
  closeModal('modal-friends');
  switchMode('match');
}

registerActions({
  click: {
    friendMatchCurrent,
    friendOpen: el => friendOpen(el.dataset.arg),
    friendUnfriendCurrent,
  },
});
