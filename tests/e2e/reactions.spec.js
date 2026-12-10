import { test, expect, enterAsGuest, modal, openApp, openLibraryTab, guestReady, showTop10 } from './support/app.js';

const reactions = page => page.locator('#m-reactions');
const reaction = (page, label) => reactions(page).getByRole('button', { name: label });

const openFirst = async page => {
  await showTop10(page);
  await page.locator('#trending-row .result-item').first().click();
  await expect(modal(page)).toBeVisible();
};

test.describe('reações rápidas', () => {
  test('convidado: marcar como visto abre o "Como foi?", e a reação fica guardada', async ({ page }) => {
    await page.clock.setFixedTime(new Date(2026, 10, 6, 12, 0));
    await enterAsGuest(page);
    await openFirst(page);
    await expect(reactions(page)).toBeHidden(); // ainda não assistido

    await page.locator('#btn-visto').click();
    // Fica aberto, com o botão em "Já visto" e o foco na primeira reação
    await expect(modal(page)).toBeVisible();
    await expect(page.locator('#btn-visto')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#btn-visto')).toHaveText('Já visto');
    await expect(reactions(page)).toBeVisible();
    await expect(reaction(page, 'Amei')).toBeFocused();
    await expect(page.locator('#m-reactions-note')).toBeHidden(); // convidado não tem amigos

    await reaction(page, 'Chorei').click();
    await expect(reaction(page, 'Chorei')).toHaveAttribute('aria-pressed', 'true');
    await expect(reaction(page, 'Amei')).toHaveAttribute('aria-pressed', 'false');
    await reaction(page, 'Ri muito').click(); // troca
    await expect(reaction(page, 'Ri muito')).toHaveAttribute('aria-pressed', 'true');
    await expect(reaction(page, 'Chorei')).toHaveAttribute('aria-pressed', 'false');

    await page.keyboard.press('Escape');
    await openLibraryTab(page, 'vistos');
    const item = page.locator('#library-content .library-item__open').first();
    await expect(item).toHaveAttribute('aria-label', /, Ri muito$/);
    // selo ilustrado (etapa 5e) no lugar do emoji
    await expect(item.locator('img.title-reaction')).toHaveAttribute('src', /icons\/reactions\/laugh\.webp$/);
    // selo pequeno no canto, não do tamanho do pôster (a regra das imagens de pôster ganhava dele)
    expect((await item.locator('img.title-reaction').boundingBox()).width).toBeLessThan(40);

    await page.reload();
    await guestReady(page);
    await openLibraryTab(page, 'vistos');
    await page.locator('#library-content .library-item__open').first().click();
    await expect(reaction(page, 'Ri muito')).toHaveAttribute('aria-pressed', 'true');
    await reaction(page, 'Ri muito').click(); // tocar de novo tira
    await expect(reactions(page).locator('[aria-pressed="true"]')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(page.locator('#library-content .title-reaction')).toHaveCount(0);
  });

  // Achado do usuário (2026-11-12): o "Já visto" ficava travado, sem como desmarcar
  test('tocar de novo em "Já visto" tira de Já assistidos, com Desfazer', async ({ page }) => {
    await enterAsGuest(page);
    await openFirst(page);
    const seen = page.locator('#btn-visto');
    await seen.click();
    await expect(seen).toHaveText('Já visto');
    await expect(seen).toBeEnabled();
    await expect(seen).toHaveAttribute('aria-label', 'Tirar de Já assistidos');
    await expect(seen).toHaveCSS('color', 'rgb(34, 197, 94)'); // continua verde quando marcado

    await seen.click();
    await expect(seen).toHaveText('Já vi');
    await expect(seen).toHaveAttribute('aria-pressed', 'false');
    await expect(reactions(page)).toBeHidden();
    await expect(page.locator('#undo-toast')).toBeVisible();
    await page.locator('#undo-toast-btn').click();
    await expect(seen).toHaveText('Já visto');
    await expect(reactions(page)).toBeVisible();

    await seen.click();
    await expect(page.locator('#undo-toast')).toBeHidden({ timeout: 8000 }); // a remoção é gravada
    const history = await page.evaluate(() => JSON.parse(localStorage.getItem('guest_history') || '[]'));
    expect(history).toHaveLength(0);
    await expect(seen).toHaveText('Já vi');
  });

  // Repasse da etapa 5e (2026-11-12): 6 selos ilustrados (Flow, Google Labs) e o ressalto ao escolher
  test('seis selos, com as duas negativas; escolher faz o selo surgir com ressalto', async ({ page }) => {
    await enterAsGuest(page);
    await openFirst(page);
    await page.locator('#btn-visto').click();
    const buttons = reactions(page).getByRole('button');
    await expect(buttons).toHaveText(['Amei', 'Chorei', 'Ri muito', 'Explodiu minha cabeça', 'Não curti', 'Dormi no meio']);
    await expect(buttons.locator('img')).toHaveCount(6);
    await expect(reactions(page).locator('img').first()).toHaveAttribute('alt', '');
    expect(await reactions(page).evaluate(el => el.textContent.match(/\p{Extended_Pictographic}/u))).toBeNull();

    await reaction(page, 'Dormi no meio').click();
    await expect(reaction(page, 'Dormi no meio')).toHaveAttribute('aria-pressed', 'true');
    const popping = await reaction(page, 'Dormi no meio').locator('img').evaluate(img => img.getAnimations().length);
    expect(popping).toBe(1);
  });

  test('com "reduzir movimento", o selo troca sem ressalto', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await enterAsGuest(page);
    await openFirst(page);
    await page.locator('#btn-visto').click();
    await reaction(page, 'Não curti').click();
    await expect(reaction(page, 'Não curti')).toHaveAttribute('aria-pressed', 'true');
    expect(await reaction(page, 'Não curti').locator('img').evaluate(img => img.getAnimations().length)).toBe(0);
  });

  // Repaginação de 2026-12-09 (captação Match + reações): fileira compacta, sem cartão em volta
  for (const width of [320, 390, 1280]) {
    test(`os 6 selos ficam numa fileira só, e o escolhido fica maior que os outros (${width}px)`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.setViewportSize({ width, height: 800 });
      await enterAsGuest(page);
      await openFirst(page);
      await page.locator('#btn-visto').click();
      await reaction(page, 'Chorei').click();
      await expect(reaction(page, 'Chorei')).toHaveAttribute('aria-pressed', 'true');
      const m = await reactions(page).evaluate(box => {
        const list = box.querySelector('.reactions__list');
        const buttons = [...list.querySelectorAll('.reaction')];
        const imgs = buttons.map(b => b.querySelector('img').getBoundingClientRect());
        return {
          tops: new Set(buttons.map(b => Math.round(b.getBoundingClientRect().top))).size,
          over: list.scrollWidth - list.clientWidth,
          chosen: imgs[1].width,
          other: imgs[0].width,
          card: getComputedStyle(buttons[0]).backgroundColor,
          rings: new Set(buttons.filter(b => b.getAttribute('aria-pressed') === 'false')
            .map(b => getComputedStyle(b.querySelector('img')).boxShadow)).size,
          chosenRing: getComputedStyle(buttons[1].querySelector('img')).boxShadow,
          otherRing: getComputedStyle(buttons[0].querySelector('img')).boxShadow,
        };
      });
      expect(m.tops).toBe(1);
      expect(m.over).toBe(0);
      expect(m.chosen).toBeGreaterThan(m.other);
      expect(m.card).toBe('rgba(0, 0, 0, 0)'); // sem o bloco em volta de cada selo
      expect(m.rings).toBe(1); // o anel vem do CSS: igual nos que não foram escolhidos
      expect(m.chosenRing).not.toBe(m.otherRing); // o escolhido ganha o anel na cor do tipo
    });
  }

  test('ao aparecer, os selos entram um a um; com "reduzir movimento", aparecem parados', async ({ page }) => {
    await enterAsGuest(page);
    await openFirst(page);
    await page.locator('#btn-visto').click();
    await expect(reactions(page)).toBeVisible();
    const delays = await reactions(page).evaluate(box => [...box.querySelectorAll('.reaction')]
      .map(b => b.getAnimations()[0]?.effect.getComputedTiming().delay ?? null));
    expect(delays.every(d => d !== null)).toBe(true);
    expect(delays).toEqual([...delays].sort((a, b) => a - b));
    expect(delays[5]).toBeGreaterThan(delays[0]);

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.locator('#btn-visto').click(); // desmarca: o "Como foi?" some
    await expect(reactions(page)).toBeHidden();
    await page.locator('#undo-toast-btn').click(); // volta: o "Como foi?" reaparece
    await expect(reactions(page)).toBeVisible();
    expect(await reactions(page).evaluate(box => box.getAnimations({ subtree: true }).length)).toBe(0);
  });

  // R2 (2026-12-09): o selo escolhido voa e fica como carimbo no botão "Já visto", no lugar do check
  // (na imagem do topo, no celular, ela já tinha saído da tela)
  for (const width of [390, 1280]) test(`carimbo: o selo voa até o "Já visto" e fica no lugar do check; troca, some e volta ao reabrir (${width}px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await enterAsGuest(page);
    await openFirst(page);
    const seal = page.locator('#btn-visto .title-seal');
    const check = page.locator('#btn-visto [data-icon="check"]');
    await expect(seal).toBeHidden(); // ainda não assistido
    await page.locator('#btn-visto').click();
    await expect(seal).toBeHidden(); // visto, mas sem reação

    // O voo dura 650 ms: com a máquina carregada a espera do teste podia não vê-lo.
    // Um observador anota o voo quando ele entra na página (como no teste do Salvar).
    await page.evaluate(() => {
      window.__flight = null;
      new MutationObserver(records => records.forEach(r => r.addedNodes.forEach(el => {
        if (!el.classList?.contains('save-flight--seal')) return;
        const v = name => parseFloat(el.style.getPropertyValue(name));
        window.__flight = { src: el.querySelector('img').getAttribute('src'), x: v('--x') + v('--dx'), y: v('--y') + v('--dy') };
      }))).observe(document.body, { childList: true });
    });
    await reaction(page, 'Ri muito').click();
    await expect.poll(() => page.evaluate(() => window.__flight)).not.toBeNull();
    const end = await page.evaluate(() => window.__flight);
    expect(end.src).toMatch(/icons\/reactions\/laugh\.webp$/);
    const box = await seal.boundingBox();
    expect(Math.abs(end.x - (box.x + box.width / 2))).toBeLessThan(2);
    expect(Math.abs(end.y - (box.y + box.height / 2))).toBeLessThan(2);
    await expect(page.locator('.save-flight--seal')).toHaveCount(0); // pousou
    await expect(seal).toBeVisible();
    await expect(seal).toHaveAttribute('src', /laugh\.webp$/);
    await expect(seal).not.toHaveClass(/is-landing/);
    await expect(check).toBeHidden();
    await expect(page.locator('#btn-visto')).toHaveText('Já visto');
    const [sealBox, btnBox] = [await seal.boundingBox(), await page.locator('#btn-visto').boundingBox()];
    expect(sealBox.y).toBeGreaterThanOrEqual(btnBox.y);
    expect(sealBox.y + sealBox.height).toBeLessThanOrEqual(btnBox.y + btnBox.height);

    await reaction(page, 'Chorei').click();
    await expect(seal).toHaveAttribute('src', /sad\.webp$/);
    await reaction(page, 'Chorei').click(); // tirou a reação
    await expect(seal).toBeHidden();
    await expect(check).toBeVisible();

    await reaction(page, 'Amei').click();
    await page.keyboard.press('Escape');
    await expect(modal(page)).toBeHidden();
    await openFirst(page);
    await expect(seal).toBeVisible();
    await expect(seal).toHaveAttribute('src', /fire\.webp$/);
  });

  test('carimbo com "reduzir movimento": aparece direto, sem voo', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await enterAsGuest(page);
    await openFirst(page);
    await page.locator('#btn-visto').click();
    await reaction(page, 'Não curti').click();
    await expect(page.locator('#btn-visto .title-seal')).toBeVisible();
    await expect(page.locator('.save-flight--seal')).toHaveCount(0);
  });

  test.describe('com conta', () => {
    test.use({ logged: true });

    const seedWatched = page => page.addInitScript(() => {
      if (sessionStorage.getItem('__db')) return;
      sessionStorage.setItem('__db', JSON.stringify({
        profiles: [{ id: 'u1', username: 'teste', display_name: 'Pessoa Teste', email: 't@t.dev', roulette_wins: 0 }],
        watch_history: [{ user_id: 'u1', tmdb_id: 1, title: 'Filme Um', poster_path: '/1.jpg', media_type: 'movie', release_year: '2020', genres: [18], watched_at: new Date(2026, 10, 1).toISOString() }],
        watchlist: [], user_preferences: [], user_badges: [], sorteio_history: [], blacklist: [], episode_progress: [],
      }));
    });

    test('a reação vai para o histórico da conta, e os amigos são avisados na tela', async ({ page }) => {
      await seedWatched(page);
      await openApp(page);
      await openLibraryTab(page, 'vistos');
      await page.locator('#library-content .library-item__open').first().click();
      await expect(page.locator('#m-reactions-note')).toHaveText('Seus amigos veem sua reação.');
      await reaction(page, 'Amei').click();
      await expect.poll(() => page.evaluate(() => window.__db.watch_history[0].reaction)).toBe('fire');
    });

    test('se o servidor não salvar, a reação volta e avisa', async ({ page }) => {
      await seedWatched(page);
      await page.addInitScript(() => { window.__TEST.failReaction = true; });
      await openApp(page);
      await openLibraryTab(page, 'vistos');
      await page.locator('#library-content .library-item__open').first().click();
      await reaction(page, 'Amei').click();
      await expect(page.locator('#toast')).toHaveText('Não foi possível salvar a reação. Tente de novo.');
      await expect(reaction(page, 'Amei')).toHaveAttribute('aria-pressed', 'false');
    });

    test('o perfil do amigo mostra as reações dele', async ({ page }) => {
      await page.addInitScript(() => {
        window.__seed = {
          friends: [{ friendship_id: 'f1', other_id: 'u2', username: 'bia', display_name: 'Bia', status: 'accepted', direction: 'sent' }],
          profiles: { u2: { username: 'bia', display_name: 'Bia', watchlist: [], badges: [], history: [
            { tmdb_id: 7, title: 'Com Reação', poster_path: '/7.jpg', media_type: 'movie', genres: [35], reaction: 'laugh' },
            { tmdb_id: 8, title: 'Sem Reação', poster_path: '/8.jpg', media_type: 'movie', genres: [35], reaction: null },
          ] } },
        };
      });
      await openApp(page);
      await page.locator('#btn-friends').click();
      await page.locator('[data-action="friendOpen"]').click();
      const cards = page.locator('#friend-history .friend-title');
      await expect(cards.first()).toHaveAttribute('aria-label', 'Com Reação · Ri muito');
      await expect(cards.first().locator('img.title-reaction')).toHaveAttribute('src', /icons\/reactions\/laugh\.webp$/);
      expect((await cards.first().locator('img.title-reaction').boundingBox()).width).toBeLessThan(40);
      await expect(cards.nth(1)).toHaveAttribute('aria-label', 'Sem Reação');
      await expect(cards.nth(1).locator('.title-reaction')).toHaveCount(0);
    });
  });
});
