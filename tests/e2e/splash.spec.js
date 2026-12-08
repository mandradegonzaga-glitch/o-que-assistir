// Abertura do app (volta à etapa 1 do repasse com o clleancode, 2026-11-11)
import { test, expect, guestReady } from './support/app.js';

const splash = page => page.locator('#splash');

test.describe('abertura', () => {
  // O ajudante dos testes marca a abertura como vista; aqui ela precisa tocar
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => sessionStorage.removeItem('splash_seen'));
  });

  test('a pilha aparece, os de cima são arremessados e a tela sobe; recarregar não repete', async ({ page }) => {
    await page.goto('/');
    await expect(splash(page)).toHaveClass(/is-playing/);
    await expect(splash(page).locator('.splash__card')).toHaveCount(4);
    await expect(splash(page)).toHaveText(/O que assistir\?/i);
    // o de cima sai do lugar antes do de baixo
    const top = splash(page).locator('.splash__card').nth(3);
    await expect.poll(() => top.evaluate(el => new DOMMatrix(getComputedStyle(el).transform).f), { timeout: 2000 }).toBeLessThan(-100);
    await expect(splash(page)).toHaveCount(0, { timeout: 3000 }); // some sozinha
    await guestReady(page); // por baixo, o app já está aberto como convidado

    await page.evaluate(() => sessionStorage.setItem('splash_seen', '1')); // a sessão já viu
    await page.reload();
    await expect(splash(page)).toHaveCount(0);
  });

  test('tocar pula', async ({ page }) => {
    await page.goto('/');
    await expect(splash(page)).toHaveClass(/is-playing/);
    await splash(page).click();
    await expect(splash(page)).toHaveCount(0, { timeout: 800 });
  });

  test('com "reduzir movimento", não aparece', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(splash(page)).toHaveCount(0);
  });

  test('com títulos guardados no aparelho, os cartões levam os pôsteres deles', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('guest_watchlist', JSON.stringify([
      { id: 1, title: 'Um', poster: '/um.jpg', type: 'movie' },
      { id: 2, title: 'Dois', poster: '/dois.jpg', type: 'movie' },
    ])));
    await page.goto('/');
    await expect(splash(page).locator('.splash__poster')).toHaveCount(2);
    await expect(splash(page).locator('.splash__poster').first()).toHaveAttribute('src', /w342\/dois\.jpg|w342\/um\.jpg/);
  });
});

// Achado do usuário (2026-12-05): ao recarregar, enquanto o app carregava, a tela mostrava só o nome,
// mais para baixo (a pilha vazia ocupava o lugar). Agora o ingresso da marca já vem no HTML, no
// lugar do cartão de baixo da abertura, pulsando de leve até o app assumir.
test.describe('enquanto o app carrega', () => {
  test('recarregando, o ingresso da marca aparece no centro, com o nome embaixo, e some quando o app abre', async ({ page }) => {
    let release;
    const held = new Promise(resolve => { release = resolve; });
    await page.route('**/src/main.js', async route => { await held; await route.fallback(); });
    await page.goto('/', { waitUntil: 'commit' }); // o main.js está segurado: a página não termina de carregar
    const ticket = splash(page).locator('.splash__stack > .splash__card:first-child > .ticket-back');
    await expect(ticket).toBeVisible();
    await expect(ticket).toContainText('Sessão de hoje');
    await expect(splash(page).locator('.splash__brand')).toBeVisible();
    const box = await ticket.boundingBox();
    const view = page.viewportSize();
    expect(Math.abs(box.x + box.width / 2 - view.width / 2)).toBeLessThan(2);
    expect(box.y).toBeGreaterThan(0);
    expect(box.y + box.height).toBeLessThan(view.height / 2 + box.height); // centrado com o nome, não empurrado para baixo
    expect(await splash(page).locator('.splash__stack').evaluate(el => getComputedStyle(el).animationName)).toBe('splash-wait');
    release();
    await guestReady(page);
    await expect(splash(page)).toHaveCount(0);
  });
});
