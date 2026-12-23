// Perfil, conta e conquistas
import { supabaseChangePassword, supabaseDeleteAccount, supabaseUpdateProfile } from '../api/supabase.js';
import { endSession } from './auth.js';
import { renderBlacklist } from './blacklist.js';
import { BADGE_CATEGORIES, computeBadgeStatuses, nearestBadges } from '../domain/badges.js';
import { personOf } from '../domain/profileName.js';
import { getLevel } from '../domain/progress.js';
import { isAccount, isGuest, session } from '../state/appState.js';
import { fillAvatar } from '../ui/avatar.js';
import { showToast } from '../ui/feedback.js';
import { enterMedalsOnce, medalGrid, medalRow } from '../ui/medals.js';
import { closeModal, confirmDialog, isModalOpen, openModal } from '../ui/modals.js';
import { selectSheetTab } from '../ui/sheetTabs.js';
import { formatCount, pluralize } from '../utils/format.js';
import { renderProgress } from './progress.js';
import { renderTasteDna } from './tasteDna.js';
import { passwordError } from '../domain/passwordStrength.js';
import { emit, on } from '../state/events.js';
import { registerActions } from '../ui/actions.js';

let medalsEntered = false;

// XP e desafios mudaram com o perfil aberto: acompanha
on('progress:changed', () => {
    if (isModalOpen('modal-profile')) {
        renderHead();
        renderProgress();
    }
});

on('profile:changed', () => {
    renderHead();
    renderTasteDna(); // o cartão de gosto leva o nome
});

function renderHead() {
    const { name, history } = session.user;
    const { streak, xp } = session.progress;
    document.getElementById('profile-title').textContent = name;
    fillAvatar(document.getElementById('profile-avatar-large'), personOf(session.userProfile));
    document.getElementById('profile-avatar').disabled = isGuest(); // o avatar é da conta
    const summary = [
        history.length > 0 && `${formatCount(history.length)} ${pluralize(history.length, 'visto', 'vistos')}`,
        streak > 1 && `${formatCount(streak)} dias seguidos`,
        `nível ${getLevel(xp).name}`,
    ].filter(Boolean).join(', ');
    document.getElementById('profile-summary').textContent = summary.charAt(0).toUpperCase() + summary.slice(1);
}

// tab: 'taste', 'progress' ou 'settings'
export function abrirPerfil(tab = 'taste') {
    emit('profile:opened');
    renderHead();
    renderProgress();
    document.getElementById('profile-name').value = session.user.name;
    document.getElementById('profile-email').value = session.user.email || '';
    renderTasteDna();
    renderBadges();
    renderBlacklist();
    ['account-section', 'change-password-section', 'delete-account-section'].forEach(id => {
        document.getElementById(id).hidden = isGuest();
    });

    openModal('modal-profile').scrollTop = 0; // a janela guardava a rolagem da última vez
    selectSheetTab(document.getElementById(`profile-tab-${tab}`));
}

async function salvarPerfil() {
    const name = document.getElementById('profile-name').value.trim();
    const email = document.getElementById('profile-email').value.trim();

    if (!name) {
        showToast("Digite um nome válido", "error");
        return;
    }

    session.user.name = name;
    session.user.email = email;

    const result = await supabaseUpdateProfile(session.currentUserId, {
        display_name: name,
        email: email
    });

    if (result.success) {
        session.userProfile = result.profile;
        emit('profile:changed');
        showToast("Perfil salvo com sucesso");
    } else {
        showToast("Erro ao salvar perfil", "error");
    }
}

// ALTERAR SENHA

async function alterarSenha() {
    if (!isAccount()) {
        showToast("Convidados não podem alterar senha", "error");
        return;
    }

    const newPassword = document.getElementById('new-password').value;
    const confirmPassword = document.getElementById('confirm-new-password').value;

    if (!newPassword || !confirmPassword) {
        showToast("Preencha os dois campos de senha", "error");
        return;
    }

    const invalid = passwordError(newPassword, confirmPassword);
    if (invalid) {
        showToast(invalid, "error");
        return;
    }

    const result = await supabaseChangePassword(newPassword);

    if (result.success) {
        document.getElementById('new-password').value = '';
        document.getElementById('confirm-new-password').value = '';
        showToast("Senha alterada com sucesso");
    } else {
        showToast("Erro ao alterar senha: " + result.error, "error");
    }
}

// DELETAR CONTA

async function deletarConta() {
    if (!isAccount()) {
        showToast("Convidados não têm conta para deletar", "error");
        return;
    }

    const confirmar = await confirmDialog({
        title: 'Deletar conta permanentemente?',
        message: 'Todos os seus dados serão apagados:\n• Watchlist\n• Avatar e foto\n• Histórico de filmes assistidos\n• Conquistas\n• Preferências\n\nEsta ação NÃO pode ser desfeita.',
        confirmLabel: 'Continuar',
        danger: true
    });

    if (!confirmar) return;

    const confirmarFinal = await confirmDialog({
        title: 'Última confirmação',
        message: 'Deseja realmente deletar sua conta?',
        confirmLabel: 'Deletar minha conta',
        danger: true
    });

    if (!confirmarFinal) return;

    showToast("Deletando conta…");

    const result = await supabaseDeleteAccount();

    if (result.success) {
        closeModal('modal-profile');
        endSession();

        showToast("Conta deletada com sucesso. Até mais");
    } else {
        showToast("Não foi possível deletar a conta. Nada foi apagado; tente de novo.", "error");
    }
}

function renderBadges() {
    const statuses = computeBadgeStatuses(session.user.history, session.user.rouletteWins, session.progress);
    const unlocked = statuses.filter(s => s.unlocked).length;
    document.getElementById('badges-progress-label').textContent = `${formatCount(unlocked)} de ${formatCount(statuses.length)}`;

    const earned = document.getElementById('badges-earned');
    earned.replaceChildren(medalGrid(statuses.filter(s => s.unlocked)));
    if (!medalsEntered) enterMedalsOnce(earned);
    medalsEntered = true;

    // As que faltam: as três mais perto à vista; todas, por categoria, só ao pedir
    const missing = statuses.filter(s => !s.unlocked);
    document.getElementById('badges-missing-box').hidden = missing.length === 0;
    document.getElementById('badges-nearest').replaceChildren(...nearestBadges(statuses).map(medalRow));
    document.getElementById('badges-missing-details').open = false;
    document.getElementById('badges-missing-label').textContent = `Ver todas as que faltam (${formatCount(missing.length)})`;
    document.getElementById('badges-missing').replaceChildren(...BADGE_CATEGORIES.flatMap(category => {
        const ofCategory = missing.filter(s => s.badge.category === category);
        if (ofCategory.length === 0) return [];
        const title = document.createElement('h4');
        title.className = 'badge-category';
        title.textContent = category;
        return [title, medalGrid(ofCategory)];
    }));
}

registerActions({
    click: {
        abrirPerfil: () => abrirPerfil(),
        alterarSenha,
        deletarConta,
        salvarPerfil,
    },
});
