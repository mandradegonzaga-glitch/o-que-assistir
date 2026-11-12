import { test, expect, enterAsGuest, modal } from './support/app.js';

// Pedido do usuário (2026-11-12): enquanto digita, os títulos vão aparecendo (busca do Início e Roleta)
const listbox = page => page.getByRole('listbox', { name: 'Sugestões de títulos' });

test.describe('busca do Início: sugestões enquanto digita', () => {
  test('aparecem a partir da 2ª letra; tocar abre o título', async ({ page }) => {
    await enterAsGuest(page);
    const input = page.locator('#direct-search');
    await input.pressSequentially('F');
    await page.waitForTimeout(500); // uma letra só não pesquisa
    await expect(listbox(page)).toBeHidden();
    await input.pressSequentially('il');
    await expect(listbox(page).getByRole('option')).toHaveCount(5);
    await expect(input).toHaveAttribute('aria-expanded', 'true');
    await expect(listbox(page).getByRole('option').first()).toContainText('Filme Um');
    await expect(listbox(page).getByRole('option').first()).toContainText('2020');
    await expect(listbox(page).locator('img').first()).toHaveAttribute('src', /\/1\.jpg$/);

    await listbox(page).getByRole('option', { name: /Filme Dois/ }).click();
    await expect(modal(page)).toBeVisible();
    await expect(page.locator('#m-title')).toHaveText('Filme Dois');
    await expect(listbox(page)).toBeHidden();
  });

  test('pelo teclado: setas escolhem, Enter abre, Esc fecha', async ({ page }) => {
    await enterAsGuest(page);
    const input = page.locator('#direct-search');
    await input.pressSequentially('Fil');
    await expect(listbox(page).getByRole('option')).toHaveCount(5);
    await input.press('ArrowDown');
    await input.press('ArrowDown');
    const active = await input.getAttribute('aria-activedescendant');
    await expect(page.locator(`#${active}`)).toContainText('Filme Dois');
    await expect(page.locator(`#${active}`)).toHaveAttribute('aria-selected', 'true');
    await input.press('Enter');
    await expect(page.locator('#m-title')).toHaveText('Filme Dois');
    await page.keyboard.press('Escape');
    await expect(modal(page)).toBeHidden(); // o título termina de fechar e devolve o foco ao campo

    await input.fill('');
    await input.pressSequentially('Fil');
    await expect(listbox(page)).toBeVisible();
    await input.press('Escape');
    await expect(listbox(page)).toBeHidden();
    await expect(input).toHaveAttribute('aria-expanded', 'false');
  });

  test('Enter sem escolher uma sugestão continua mostrando todos os resultados', async ({ page }) => {
    await enterAsGuest(page);
    const input = page.locator('#direct-search');
    await input.pressSequentially('Fil');
    await expect(listbox(page)).toBeVisible();
    await input.press('Enter');
    await expect(page.locator('#results-area .result-item')).toHaveCount(5);
    await expect(listbox(page)).toBeHidden();
  });
});

test.describe('Roleta: sugestões, pôster e resultado', () => {
  const openRoulette = async page => {
    await enterAsGuest(page);
    await page.locator('#tab-mode-roulette').click();
  };
  const pick = async (page, query, name) => {
    await page.locator('#roulette-input').fill('');
    await page.locator('#roulette-input').pressSequentially(query);
    await listbox(page).getByRole('option', { name: new RegExp(name) }).click();
  };

  test('escolher uma sugestão põe o título com pôster; digitar e Enter ainda põe o nome', async ({ page, tmdbUrls }) => {
    await openRoulette(page);
    await pick(page, 'Fil', 'Filme Um');
    // filmes e séries pelos caminhos que o intermediário do TMDB aceita (/search/multi é recusado)
    const searches = tmdbUrls.map(u => u.pathname.replace(/^.*\/tmdb/, '')).filter(p => p.startsWith('/search/'));
    expect(new Set(searches)).toEqual(new Set(['/search/movie', '/search/tv']));
    const chip = page.locator('#roulette-pool .pool-tag').first();
    await expect(chip).toContainText('Filme Um');
    await expect(chip.locator('img')).toHaveAttribute('src', /\/1\.jpg$/);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('roulette_items')));
    expect(saved[0]).toMatchObject({ name: 'Filme Um', id: 1, type: 'movie', poster: '/1.jpg' });

    await page.locator('#roulette-input').fill('Um nome qualquer');
    await page.locator('#roulette-input').press('Enter');
    await expect(page.locator('#roulette-pool .pool-tag')).toHaveCount(2);
    await expect(page.locator('#roulette-pool .pool-tag').nth(1).locator('img')).toHaveCount(0);
  });

  test('nomes salvos do jeito antigo continuam na roda', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('roulette_items', JSON.stringify(['Duna', 'Parasita'])));
    await openRoulette(page);
    await expect(page.locator('#roulette-pool .pool-tag')).toHaveText(['Duna', 'Parasita']);
  });

  test('girar: luzes piscam, e o resultado traz o pôster, "Ver título" e "Girar de novo"', async ({ page }) => {
    await openRoulette(page);
    await pick(page, 'Fil', 'Filme Um');
    await pick(page, 'Fil', 'Filme Dois');
    const spin = page.locator('#btn-girar');
    await expect(spin).toBeEnabled();
    await expect(page.locator('.roulette-wheel-wrapper #btn-girar')).toHaveCount(1); // o botão é o centro da roda
    await spin.click();
    await expect(page.locator('.roulette-wheel-wrapper')).toHaveClass(/is-spinning/);

    const result = page.locator('#roulette-winner');
    await expect(result).toBeVisible({ timeout: 10000 });
    await expect(page.locator('.roulette-wheel-wrapper')).not.toHaveClass(/is-spinning/);
    const name = await result.locator('.roulette-winner__name .sr-only').textContent(); // o nome inteiro, para leitor de tela
    expect(['Filme Um', 'Filme Dois']).toContain(name);
    // letras que surgem uma a uma (clleancode): uma por letra (sem os espaços), com atrasos crescentes
    const delays = await result.locator('.roulette-winner__name .letter').evaluateAll(els => els.map(el => parseFloat(getComputedStyle(el).animationDelay)));
    expect(delays).toHaveLength(name.replace(/\s/g, '').length);
    expect(delays[delays.length - 1]).toBeGreaterThan(delays[0]);
    await expect(result.locator('img')).toHaveAttribute('src', /\/(1|2)\.jpg$/);
    await expect(result.getByRole('button', { name: 'Girar de novo' })).toBeVisible();
    await result.getByRole('button', { name: 'Ver título' }).click();
    await expect(page.locator('#m-title')).toHaveText(name);
  });

  test('o texto de exemplo do campo cabe inteiro', async ({ page }) => {
    await openRoulette(page);
    await page.setViewportSize({ width: 360, height: 740 }); // a aba do topo some no celular: muda depois de abrir
    const fits = await page.locator('#roulette-input').evaluate(el => {
      const style = getComputedStyle(el);
      const ctx = document.createElement('canvas').getContext('2d');
      ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const room = el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      return ctx.measureText(el.placeholder).width <= room;
    });
    expect(fits).toBe(true);
  });
});
