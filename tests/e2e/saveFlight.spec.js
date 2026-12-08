// Captação de 2026-12-08 (60fps, visto no theinternetdesigns): ao tocar em Salvar na página do
// título, o pôster voa até a Biblioteca (aba do topo no computador, barra de baixo no celular),
// que dá um pulinho ao receber. Tirar da lista não voa; "reduzir movimento" só salva.
import { test, expect, enterAsGuest, modal, showTop10, LIST } from './support/app.js';

const openFirst = async page => {
  await showTop10(page);
  await page.locator('#trending-row .result-item').first().click();
  await expect(modal(page)).toBeVisible();
};

const flight = page => page.locator('.save-flight');

// Onde o pôster termina: o ponto de partida (--x, --y) mais o deslocamento (--dx, --dy)
const landing = page => flight(page).evaluate(el => {
  const v = name => parseFloat(el.style.getPropertyValue(name));
  return { x: v('--x') + v('--dx'), y: v('--y') + v('--dy') };
});
const center = async locator => {
  const b = await locator.boundingBox();
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};

for (const [width, target] of [[1280, '#tab-mode-library'], [390, '#nav-library']]) {
  test(`Salvar: o pôster voa até a Biblioteca, que pulsa (${width}px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await enterAsGuest(page);
    await openFirst(page);
    // O pulinho dura 350 ms: com a máquina carregada a espera do teste podia não ver a classe.
    // Um observador anota quando ela entra.
    await page.locator(target).evaluate(tab => {
      window.__received = false;
      new MutationObserver(() => { if (tab.classList.contains('is-receiving')) window.__received = true; })
        .observe(tab, { attributes: true, attributeFilter: ['class'] });
    });
    await page.locator('#btn-salvar').click();
    await expect(modal(page)).toBeHidden();

    await expect(flight(page)).toHaveCount(1);
    await expect(flight(page).locator('img')).toHaveAttribute('src', new RegExp(`w185${LIST[0].poster_path}`));
    const end = await landing(page);
    const tab = await center(page.locator(target));
    expect(Math.abs(end.x - tab.x)).toBeLessThan(2);
    expect(Math.abs(end.y - tab.y)).toBeLessThan(2);

    // terminado o voo, nada fica para trás
    await expect(flight(page)).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => window.__received)).toBe(true);
    await expect(page.locator(target)).not.toHaveClass(/is-receiving/);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('guest_watchlist')).length)).toBe(1);
  });
}

test('tirar da lista não voa', async ({ page }) => {
  await enterAsGuest(page);
  await openFirst(page);
  await page.locator('#btn-salvar').click();
  await expect(flight(page)).toHaveCount(0); // o primeiro voo acabou
  await page.locator('#trending-row .result-item').first().click();
  await page.locator('#btn-salvar').click();
  await expect(modal(page)).toBeHidden();
  expect(await flight(page).count()).toBe(0);
});

test.describe('reduzir movimento', () => {
  test.use({ reducedMotion: 'reduce' });

  test('só salva, sem voo', async ({ page }) => {
    await enterAsGuest(page);
    await openFirst(page);
    await page.locator('#btn-salvar').click();
    await expect(modal(page)).toBeHidden();
    expect(await flight(page).count()).toBe(0);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('guest_watchlist')).length)).toBe(1);
  });
});
