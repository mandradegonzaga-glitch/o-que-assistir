// Avatar da conta (#modal-avatar): montar um desenho com as peças de src/ui/avatarDrawing.js ou usar
// uma foto. A escolha fica em profiles.avatar_url (src/domain/avatar.js) e só amigos aceitos a veem.
import { supabaseKeepOnlyAvatar, supabaseUpdateProfile, supabaseUploadAvatar } from '../api/supabase.js';
import { drawnAvatar, parseAvatar, photoAvatar } from '../domain/avatar.js';
import { personOf } from '../domain/profileName.js';
import { session } from '../state/appState.js';
import { emit } from '../state/events.js';
import { registerActions } from '../ui/actions.js';
import { fillAvatar } from '../ui/avatar.js';
import { PARTS, avatarSvg, completeLook, randomLook } from '../ui/avatarDrawing.js';
import { whileBusy } from '../ui/busy.js';
import { showToast } from '../ui/feedback.js';
import { closeModal, openModal } from '../ui/modals.js';
import { revealTab } from '../ui/navigation.js';
import { createPhotoCrop } from '../ui/photoCrop.js';
import { selectSheetTab } from '../ui/sheetTabs.js';

const byId = id => document.getElementById(id);
const crop = createPhotoCrop(byId('avatar-crop'), byId('avatar-zoom'));

// Uma cor não tem aba própria: aparece junto da peça que ela pinta
const colorParts = new Set(Object.values(PARTS).map(part => part.color));
const TABS = Object.keys(PARTS).filter(key => !colorParts.has(key));

let look = null;
let photoPicked = false;

// MONTAR

const groupHtml = key => {
  const { label, options, colors, closeUp } = PARTS[key];
  const kind = colors ? 'avatar-color' : `avatar-option${closeUp ? ' avatar-option--close' : ''}`;
  const buttons = Object.entries(options).map(([id, option]) =>
    `<button type="button" role="radio" class="${kind}" data-action="pickAvatarOption" data-part="${key}" data-arg="${id}" aria-label="${option.label}" title="${option.label}"${colors ? ` style="--color: ${option.value}"` : ''}></button>`);
  return `<div class="${colors ? 'avatar-colors' : 'avatar-options'}" role="radiogroup" aria-label="${label}">${buttons.join('')}</div>`;
};

function selectPart(key) {
  byId('avatar-parts').querySelectorAll('[role="tab"]').forEach(tab => {
    const selected = tab.dataset.arg === key;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
    if (selected) revealTab(byId('avatar-parts'), tab);
  });
  const { color } = PARTS[key];
  byId('avatar-options').innerHTML = groupHtml(key) + (color ? groupHtml(color) : '');
  byId('avatar-options').setAttribute('aria-labelledby', `avatar-part-${key}`);
  drawLook();
}

// Os botões ficam (o foco não se perde); muda o desenho de cada um e qual está escolhido
function drawLook() {
  byId('avatar-preview').innerHTML = avatarSvg(look);
  byId('avatar-options').querySelectorAll('[role="radio"]').forEach(button => {
    const { part, arg } = button.dataset;
    const checked = look[part] === arg;
    button.setAttribute('aria-checked', String(checked));
    button.tabIndex = checked ? 0 : -1;
    if (!PARTS[part].colors) button.innerHTML = avatarSvg({ ...look, [part]: arg });
  });
}

function changeLook(next) {
  look = next;
  drawLook();
}

// FOTO

function showPhotoStage(picked) {
  photoPicked = picked;
  const hasPhoto = Boolean(parseAvatar(session.userProfile.avatar_url)?.path);
  byId('avatar-crop-box').hidden = !picked;
  byId('avatar-photo').hidden = picked || !hasPhoto;
  byId('avatar-photo-empty').hidden = picked || hasPhoto;
  const choose = byId('avatar-choose');
  choose.textContent = picked || hasPhoto ? 'Escolher outra foto' : 'Escolher foto';
  choose.className = picked ? 'btn-outline' : 'btn-main'; // o destaque fica no próximo passo
  updateSave();
}

async function loadPhoto(input) {
  const [file] = input.files;
  input.value = ''; // escolher o mesmo arquivo de novo também avisa
  if (!file) return;
  try {
    await crop.load(file);
  } catch {
    showToast('Não consegui abrir essa foto. Tente uma JPEG ou PNG.', 'error');
    return;
  }
  showPhotoStage(true);
}

// ABRIR E SALVAR

const onPhotoTab = () => !byId('avatar-panel-photo').hidden;

// Na aba Foto, sem uma foto nova, não há o que salvar
function updateSave() {
  byId('avatar-save').disabled = onPhotoTab() && !photoPicked;
}

function selectTab(tab) {
  selectSheetTab(tab);
  updateSave();
}

function openAvatarMaker() {
  const { avatar_url: saved } = session.userProfile;
  const avatar = parseAvatar(saved);
  look = completeLook(avatar?.look ?? {});
  byId('avatar-parts').innerHTML = TABS.map(key =>
    `<button type="button" role="tab" id="avatar-part-${key}" class="chip" aria-controls="avatar-options" data-action="selectAvatarPart" data-arg="${key}">${PARTS[key].label}</button>`).join('');
  fillAvatar(byId('avatar-photo'), personOf(session.userProfile));
  showPhotoStage(false);
  byId('avatar-clear').hidden = !avatar;
  openModal('modal-avatar').scrollTop = 0;
  selectTab(byId(avatar?.path ? 'avatar-tab-photo' : 'avatar-tab-drawn'));
  selectPart(TABS[0]);
}

async function save(avatar, message) {
  const result = await supabaseUpdateProfile(session.currentUserId, { avatar_url: avatar });
  if (!result.success) {
    showToast('Não foi possível salvar o avatar. Tente de novo.', 'error');
    return;
  }
  session.userProfile = result.profile;
  supabaseKeepOnlyAvatar(session.currentUserId, parseAvatar(avatar)?.path); // a foto antiga não fica guardada
  emit('profile:changed');
  closeModal('modal-avatar');
  showToast(message);
}

async function savePhoto() {
  const upload = await supabaseUploadAvatar(session.currentUserId, await crop.toJpeg());
  if (upload.success) await save(photoAvatar(upload.path), 'Foto salva');
  else showToast('Não foi possível enviar a foto. Tente de novo.', 'error');
}

function saveAvatar(button) {
  whileBusy(button, () => (onPhotoTab() ? savePhoto() : save(drawnAvatar(look), 'Avatar salvo')), { label: 'Salvando…' });
}

registerActions({
  click: {
    chooseAvatarPhoto: () => byId('avatar-file').click(),
    clearAvatar: button => whileBusy(button, () => save(null, 'De volta à inicial do seu nome')),
    openAvatarMaker,
    pickAvatarOption: ({ dataset }) => changeLook({ ...look, [dataset.part]: dataset.arg }),
    randomAvatar: () => changeLook(randomLook()),
    saveAvatar,
    selectAvatarPart: tab => selectPart(tab.dataset.arg),
    selectAvatarTab: selectTab,
  },
  change: {
    loadAvatarPhoto: loadPhoto,
  },
});
