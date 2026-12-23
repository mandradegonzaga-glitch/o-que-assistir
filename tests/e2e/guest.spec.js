import { test, expect, enterAsGuest, modal, openLibrary, openLibraryTab, showTop10, guestReady, openProfile } from './support/app.js';

const openFirst = async page => {
  await showTop10(page);
  await page.locator('#trending-row .result-item').first().click();
  await expect(modal(page)).toBeVisible();
};

test.describe('convidado', () => {
  // Como no O que jogar (2026-12-02): sem conta, o app abre direto no conteúdo; entrar é opcional
  test('sem conta, abre direto no app, sem tela de entrada nem boas-vindas por cima', async ({ page }) => {
    await page.goto('/');
    await guestReady(page);
    await expect(page.locator('#login-overlay')).toBeHidden();
    await expect(page.locator('#view-discover')).toBeVisible();
    await expect(page.locator('#toast')).not.toHaveText(/Convidado/);
  });

  test('"Entrar" no topo abre a entrada; "Agora não" e Esc voltam ao app', async ({ page }) => {
    await enterAsGuest(page);
    await page.locator('#btn-login').click();
    await expect(page.locator('#login-overlay')).toBeVisible();
    await expect(page.locator('#login-email')).toBeVisible();
    await page.locator('#login-form').getByRole('button', { name: 'Agora não' }).click();
    await expect(page.locator('#login-overlay')).toBeHidden();

    await page.locator('#btn-login').click();
    await page.locator('#register-tab').click();
    await page.locator('#register-form').getByRole('button', { name: 'Agora não' }).click();
    await expect(page.locator('#login-overlay')).toBeHidden();

    await page.locator('#btn-login').click();
    await page.keyboard.press('Escape');
    await expect(page.locator('#login-overlay')).toBeHidden();
    await expect(page.locator('#btn-login')).toBeFocused(); // o foco volta para quem abriu
  });

  test('lista e vistos continuam depois de recarregar', async ({ page }) => {
    // Meio-dia: de madrugada, "Madrugador" apareceria antes de "Iniciante"
    await page.clock.setFixedTime(new Date(2026, 10, 3, 12, 0));
    await enterAsGuest(page);
    await openFirst(page);
    await page.locator('#btn-salvar').click();
    await expect(page.locator('#library-content .library-item')).toHaveCount(1);

    await openFirst(page);
    await page.locator('#btn-visto').click();
    await expect(page.locator('#achievement-name')).toHaveText('Iniciante');
    // "Já vi" deixa o título aberto (para o "Como foi?"); aberto, o endereço reabriria ele ao recarregar
    await page.keyboard.press('Escape');
    await expect(modal(page)).toBeHidden();

    await page.reload();
    await guestReady(page);
    await expect(page.locator('#library-content .library-item')).toHaveCount(1);
    await openLibraryTab(page, 'vistos');
    await expect(page.locator('#library-content .library-item')).toHaveCount(1);
  });

  test('remover e desfazer funcionam', async ({ page }) => {
    await enterAsGuest(page);
    await openFirst(page);
    await page.locator('#btn-salvar').click();
    await expect(modal(page)).toBeHidden();
    await openLibrary(page);
    const items = page.locator('#library-content .library-item:visible');
    await expect(items).toHaveCount(1);
    await items.first().hover(); // o x aparece ao passar o mouse, como em Minhas Listas
    await page.locator('#library-content .remove-btn').click();
    await expect(items).toHaveCount(0);
    await page.locator('#undo-toast-btn').click();
    await expect(items).toHaveCount(1);
  });

  test('roleta continua depois de recarregar', async ({ page }) => {
    await enterAsGuest(page);
    await page.locator('#tab-mode-roulette').click();
    await page.locator('#roulette-input').fill('Duna');
    await page.locator('#roulette-input').press('Enter');
    await page.reload();
    await guestReady(page);
    await expect(page.locator('.pool-tag')).toContainText('Duna');
  });

  test('ganha sequência e XP, sem repetir no mesmo dia', async ({ page }) => {
    await enterAsGuest(page);
    await openProfile(page, 'Progresso');
    await expect(page.locator('#streak-current')).toHaveText('1 dia seguido');
    await expect(page.locator('#level-xp')).toHaveText('5 de 100 XP para Aprendiz');

    await page.reload();
    await guestReady(page);
    await openProfile(page, 'Progresso');
    await expect(page.locator('#level-xp')).toHaveText('5 de 100 XP para Aprendiz');
  });

  test('sequência continua de um dia para o outro', async ({ page }) => {
    await page.addInitScript(() => {
      const yesterday = new Date(Date.now() - 86_400_000);
      const pad = n => String(n).padStart(2, '0');
      const day = `${yesterday.getFullYear()}-${pad(yesterday.getMonth() + 1)}-${pad(yesterday.getDate())}`;
      if (!localStorage.getItem('guest_progress')) localStorage.setItem('guest_progress', JSON.stringify({ xp: 97, streak: 6, bestStreak: 6, lastVisit: day, log: [] }));
    });
    await enterAsGuest(page);
    // Um toque fecha a faixa, e a próxima da fila entra sem esperar os 3 s
    await expect(page.locator('#achievement-name')).toHaveText('Foguinho');
    await page.locator('#achievement').click();
    await expect(page.locator('#achievement-name')).toHaveText('Nível Aprendiz', { timeout: 2000 });
    await openProfile(page, 'Progresso');
    await expect(page.locator('#streak-current')).toHaveText('7 dias seguidos');
    await expect(page.locator('#profile-summary')).toHaveText('7 dias seguidos, nível Aprendiz');
    await expect(page.locator('.streak__day[aria-current]')).toHaveClass(/is-visited/);
    await expect(page.locator('#level-name')).toHaveText('Aprendiz');
    await expect(page.locator('.medal.unlocked', { hasText: 'Foguinho' })).toBeVisible();
    await expect(page.locator('#badges-progress-label')).toHaveText('1 de 26');
  });

  test('conquista bloqueada mostra quanto falta', async ({ page }) => {
    await page.addInitScript(() => {
      const yesterday = new Date(Date.now() - 86_400_000);
      const pad = n => String(n).padStart(2, '0');
      const day = `${yesterday.getFullYear()}-${pad(yesterday.getMonth() + 1)}-${pad(yesterday.getDate())}`;
      if (!localStorage.getItem('guest_progress')) localStorage.setItem('guest_progress', JSON.stringify({ xp: 97, streak: 6, bestStreak: 6, lastVisit: day, log: [] }));
    });
    await enterAsGuest(page);
    await openProfile(page, 'Progresso');
    const medal = name => page.locator('#profile-panel-progress').getByRole('button', { name });
    const detail = page.locator('#badges-missing .medal-detail:visible');

    // Mais perto de sair à vista: a que tem mais andamento vem primeiro. As outras, só ao pedir
    await expect(page.locator('#badges-nearest li')).toHaveCount(3);
    await expect(page.locator('#badges-nearest li').first()).toContainText('Constante');
    await expect(medal('Constante')).toBeHidden();
    await page.getByText('Ver todas as que faltam (25)').click();

    // Sequência de 7 dias: Constante (30) está em 7 de 30, no anel e na explicação
    await medal('Constante').click();
    await expect(medal('Constante')).toHaveAttribute('aria-expanded', 'true');
    await expect(detail).toHaveText(/30 dias seguidos no app\s*7 de 30/);
    expect(await medal('Constante').locator('.medal__disc').evaluate(el => Number(el.style.getPropertyValue('--done')))).toBeCloseTo(7 / 30);
    // A explicação abre embaixo da linha da medalha, sem empurrar as vizinhas
    const [medalBox, detailBox, nextBox] = [await medal('Constante').boundingBox(), await detail.boundingBox(), await medal('Madrugador').boundingBox()];
    expect(detailBox.y).toBeGreaterThanOrEqual(medalBox.y + medalBox.height);
    expect(nextBox.y).toBeLessThan(detailBox.y);

    // Uma por vez; tocar de novo fecha
    await medal('Madrugador').click(); // "fez ou não fez" não mostra contagem
    await expect(detail).toHaveText(/Ainda não desbloqueada/);
    await medal('Madrugador').click();
    await expect(detail).toHaveCount(0);

    // A ganha fica à parte, também com a explicação
    await medal('Foguinho').click();
    await expect(page.locator('#badges-earned .medal-detail:visible')).toHaveText(/Desbloqueada/);
  });
});

test.describe('de convidado para conta', () => {
  test.use({ logged: true });

  test('o que o convidado guardou é oferecido à conta', async ({ page }) => {
    await page.addInitScript(() => {
      if (sessionStorage.getItem('__seeded')) return;
      sessionStorage.setItem('__seeded', '1');
      localStorage.setItem('guest_watchlist', JSON.stringify([{ id: 2, title: 'Filme Dois', poster: '/2.jpg', type: 'movie' }]));
    });
    await page.goto('/');
    await expect(page.locator('#confirm-message')).toContainText('1 em Quero Assistir');
    await page.locator('#confirm-ok').click();
    await expect(page.locator('#toast')).toContainText('Lista trazida');
    expect(await page.evaluate(() => ({ list: window.__db.watchlist.map(i => i.title), left: localStorage.getItem('guest_watchlist') }))).toEqual({ list: ['Filme Dois'], left: null });
  });

  const plantEpisodes = page => page.addInitScript(() => {
    if (sessionStorage.getItem('__seeded')) return;
    sessionStorage.setItem('__seeded', '1');
    localStorage.setItem('guest_watchlist', JSON.stringify([{ id: 2, title: 'Filme Dois', poster: '/2.jpg', type: 'movie' }]));
    localStorage.setItem('guest_episodes', JSON.stringify({
      77: { id: 77, title: 'Série Sete', poster: '/7.jpg', type: 'tv', keys: ['77-s1-e1', '77-s1-e2'] },
      88: { id: 88, title: 'Dorama Oito', poster: '/8.jpg', type: 'dorama', keys: ['88-s2-e3'] },
    }));
  });

  test('episódios marcados como convidado vão para a conta', async ({ page }) => {
    await plantEpisodes(page);
    await page.goto('/');
    await expect(page.locator('#confirm-message')).toContainText('1 em Quero Assistir e o progresso de 2 séries');
    await page.locator('#confirm-ok').click();
    await expect(page.locator('#toast')).toContainText('Lista trazida');
    const result = await page.evaluate(() => ({
      episodes: window.__db.episode_progress.map(e => `${e.series_title}/${e.media_type}/T${e.season_number}E${e.episode_number}`).sort(),
      left: localStorage.getItem('guest_episodes'),
    }));
    expect(result).toEqual({ episodes: ['Dorama Oito/dorama/T2E3', 'Série Sete/tv/T1E1', 'Série Sete/tv/T1E2'], left: null });

    // Em Andamento da conta já mostra as duas
    await openLibraryTab(page, 'andando');
    await expect(page.locator('.up-next-card')).toHaveCount(2);
  });

  test('se o banco falhar, os episódios continuam no aparelho', async ({ page }) => {
    await plantEpisodes(page);
    await page.goto('/');
    await page.evaluate(() => { window.__TEST.failUpsert = true; });
    await page.locator('#confirm-ok').click();
    await expect(page.locator('#toast')).toHaveText(/Nada foi perdido/);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('guest_episodes'))[77].keys)).toEqual(['77-s1-e1', '77-s1-e2']);
  });

  test('plataformas e progresso ficam na conta', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#user-display')).toHaveText('Pessoa Teste');
    await openProfile(page, 'Ajustes');
    await page.locator('#my-providers label', { hasText: 'Netflix' }).locator('input').check();
    await expect.poll(() => page.evaluate(() => window.__db.user_metadata?.my_providers)).toEqual(['8']);
    await expect.poll(() => page.evaluate(() => window.__db.user_metadata?.progress?.streak)).toBe(1);

    // Outro aparelho: sem nada salvo localmente, vem da conta
    await page.evaluate(() => localStorage.removeItem('my_providers'));
    await page.reload();
    await expect(page.locator('#input-provider option[value="minhas"]')).toHaveCount(1);
  });
});
