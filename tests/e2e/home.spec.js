// Parte D (2026-12-05): o resto do Início no estilo das partes A a C. "Outros jeitos de escolher"
// eram 3 caixas com borda e frase; o Histórico era uma faixa da largura toda com um botão só, que
// abria uma janela. Agora: pílulas como as dos filtros e uma fileira de pôsteres como Em alta.
import { test, expect, enterAsGuest, modal, LIST } from './support/app.js';

const modes = page => page.locator('.fun-modes .fun-mode');
const draws = page => page.locator('#draws-row');

// Lá em cima, na linha dos filtros (pedido do usuário, 2026-12-05): no computador à direita, depois
// de uma divisória; no celular, numa fileira própria logo abaixo dos filtros
test.describe('outros jeitos de escolher', () => {
  const lastFilter = page => page.locator('.filter-bar .filter-pill').last();

  test('no computador: na linha dos filtros, à direita, só com o nome; a frase fica para o leitor de tela', async ({ page }) => {
    await enterAsGuest(page);
    await expect(modes(page).locator('.fun-mode__name')).toHaveText(['Surpreenda-me', 'Sessão às escuras', 'Cine-batalha']);
    const filter = await lastFilter(page).boundingBox();
    const boxes = await modes(page).evaluateAll(els => els.map(e => e.getBoundingClientRect().toJSON()));
    for (const b of boxes) {
      expect(Math.abs(b.top - filter.y)).toBeLessThan(2); // mesma linha
      expect(Math.abs(b.height - filter.height)).toBeLessThan(1); // mesma família de pílula
      expect(b.left).toBeGreaterThan(filter.x + filter.width);
    }
    // logo depois dos filtros (sem um vão no meio) e na mesma cor deles
    expect(boxes[0].left - (filter.x + filter.width)).toBeLessThan(40);
    const color = el => getComputedStyle(el).color;
    expect(await modes(page).first().evaluate(color)).toBe(await lastFilter(page).evaluate(color));
    const group = page.locator('.fun-modes');
    expect(await group.evaluate(el => getComputedStyle(el).borderLeftStyle)).toBe('solid'); // a divisória
    const pill = modes(page).first();
    expect(await pill.evaluate(el => parseFloat(getComputedStyle(el).borderRadius) >= el.offsetHeight / 2 - 1)).toBe(true);
    await expect(pill.locator('.fun-mode__desc')).toHaveClass(/sr-only/);
    await expect(pill).toHaveAccessibleDescription('Um gênero que você quase nunca vê');
    await expect(page.locator('.fun-modes svg, .fun-modes [data-ph]')).toHaveCount(0);
    // sai a seção lá de baixo
    await expect(page.locator('#fun-modes-title')).toHaveCount(0);
    expect(await group.evaluate(el => el.offsetTop)).toBeLessThan(await page.locator('#trending-row').evaluate(el => el.offsetTop));
  });

  test('no celular: fileira própria logo abaixo dos filtros, que rola de lado sem barra, e a página não', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await enterAsGuest(page);
    const filter = await lastFilter(page).boundingBox();
    const boxes = await modes(page).evaluateAll(els => els.map(e => e.getBoundingClientRect().toJSON()));
    expect(new Set(boxes.map(b => Math.round(b.top))).size).toBe(1);
    expect(boxes[0].top).toBeGreaterThan(filter.y + filter.height);
    expect(boxes[0].top - (filter.y + filter.height)).toBeLessThan(24);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    expect(await page.locator('.fun-modes').evaluate(el => getComputedStyle(el).scrollbarWidth)).toBe('none');
  });
});

test.describe('seus últimos sorteios', () => {
  const seed = (page, list) => page.addInitScript(items => {
    if (!sessionStorage.getItem('__seeded')) {
      sessionStorage.setItem('__seeded', '1');
      localStorage.setItem('sorteio_history', JSON.stringify(items));
    }
  }, list);
  const entry = (item, media_type = 'movie') => ({ id: item.id, title: item.title, poster_path: item.poster_path, media_type });

  test('sem sorteios, a fileira não aparece; a faixa e a janela antigas não existem mais', async ({ page }) => {
    await enterAsGuest(page);
    await expect(draws(page)).toBeHidden();
    await expect(page.locator('#btn-show-history, #modal-sorteio-history')).toHaveCount(0);
  });

  test('o sorteado entra primeiro na fileira, que fica entre Lançamentos e as Indicações', async ({ page }) => {
    await enterAsGuest(page);
    await page.locator('#btn-sortear').click();
    await expect(modal(page)).toBeVisible();
    const name = await page.locator('#m-title').textContent();
    await page.keyboard.press('Escape');
    await expect(modal(page)).toBeHidden();
    await expect(draws(page)).toBeVisible();
    await expect(draws(page).locator('.result-item')).toHaveCount(1);
    await expect(draws(page).locator('.result-item__name')).toHaveText([name]);
    // A nota no pôster, como nas outras fileiras (2026-12-09)
    await expect(draws(page).locator('.poster-badge--rating')).toHaveText('8,5');
    const [releases, row, daily] = await Promise.all(['#releases-row', '#draws-row', '#daily-row'].map(s => page.locator(s).evaluate(el => el.offsetTop)));
    expect(row).toBeGreaterThan(releases);
    expect(row).toBeLessThan(daily);
  });

  test('tocar num pôster abre o título; as setas do título andam pelo histórico a partir dele', async ({ page }) => {
    await seed(page, LIST.slice(0, 3).map(i => entry(i)));
    await enterAsGuest(page);
    await expect(draws(page).locator('.result-item')).toHaveCount(3);
    await draws(page).locator('.result-item').nth(1).click();
    await expect(page.locator('#m-title')).toHaveText(LIST[1].title);
    await expect(page.locator('#history-indicator')).toHaveText('2/3');
  });

  // Sorteios guardados antes de o histórico ter a nota (2026-12-09): a nota vem do TMDB
  test('sorteios antigos, sem nota guardada, ganham a nota no pôster', async ({ page }) => {
    await seed(page, LIST.slice(0, 2).map(i => entry(i)));
    await enterAsGuest(page);
    await expect(draws(page).locator('.poster-badge--rating')).toHaveText(['8,5', '8,5']);
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('sorteio_history')).map(h => h.vote_average))).toEqual([8.5, 8.5]);

  });

  test('série guardada abre como série', async ({ page }) => {
    await seed(page, [entry(LIST[0], 'tv')]);
    await enterAsGuest(page);
    await expect(draws(page).locator('.result-item')).toHaveAttribute('data-media', 'tv');
  });

  // "Limpar" já na fileira, sem abrir "Ver tudo" (pedido do usuário, 2026-12-05)
  test('"Limpar" fica à vista na fileira, pergunta antes e some com ela', async ({ page }) => {
    await seed(page, LIST.map(i => entry(i)));
    await enterAsGuest(page);
    const clear = draws(page).getByRole('button', { name: 'Limpar histórico' });
    await expect(clear).toBeVisible();
    await clear.click();
    await page.locator('#confirm-ok').click();
    await expect(draws(page)).toBeHidden();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('sorteio_history')))).toEqual([]);
  });

  // Pedido de 2026-12-08: em cinza e pequenos, os títulos das fileiras ficavam apagados. Agora em
  // branco e maiores, sem empurrar "Ver tudo"/"Limpar histórico" para fora, nem no celular estreito.
  for (const width of [1280, 320]) {
    test(`títulos das fileiras em destaque e cabendo na linha (${width}px)`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await seed(page, LIST.slice(0, 3).map(i => entry(i)));
      await enterAsGuest(page);
      await expect(draws(page)).toBeVisible();
      await expect(page.locator('#trending-row .result-item').first()).toBeVisible();
      const heads = await page.locator('.home-row:not([hidden]) .home-row__head').evaluateAll(els => els.map(head => {
        const title = head.querySelector('.home-row__title');
        const actions = head.querySelector('.home-row__actions');
        const t = title.getBoundingClientRect();
        const a = actions?.getBoundingClientRect();
        return {
          id: title.id,
          color: getComputedStyle(title).color,
          size: parseFloat(getComputedStyle(title).fontSize),
          fits: head.scrollWidth <= head.clientWidth && (!a || a.width === 0 || t.right <= a.left),
        };
      }));
      expect(heads.map(h => h.id)).toEqual(expect.arrayContaining(['trending-title', 'draws-title', 'daily-picks-title']));
      for (const h of heads) {
        expect(h.color, h.id).toBe('rgb(255, 255, 255)');
        expect(h.size, h.id).toBeGreaterThanOrEqual(18);
        expect(h.fits, h.id).toBe(true);
      }
    });
  }
});
