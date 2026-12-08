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

  // Captação da Roleta (2026-12-08): roda em tons de grafite; ao parar, a fatia vencedora acende na
  // cor do tipo escolhido e as outras escurecem. Lê o pixel da fatia sob o ponteiro (topo) e o da
  // fatia oposta (base), perto da borda, longe dos nomes.
  test('roda em cinza; ao parar, a vencedora acende na cor do tipo e as outras escurecem', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(() => localStorage.setItem('roulette_items', JSON.stringify(['Duna', 'Parasita'])));
    await enterAsGuest(page);
    await page.locator('#btn-tv').click(); // Séries: a cor do tipo não é a amarela padrão
    await page.locator('#tab-mode-roulette').click();
    // Pontos perto da borda, longe dos nomes: com 2 opções, a 1ª fatia é a metade direita antes do
    // giro (a divisa passa pelo topo)
    const pixels = selector => page.locator(selector).evaluate(canvas => {
      const ctx = canvas.getContext('2d');
      const at = (x, y) => [...ctx.getImageData(Math.round(canvas.width * x), Math.round(canvas.height * y), 1, 1).data.slice(0, 3)];
      return { right: at(0.96, 0.5), left: at(0.04, 0.5) };
    });
    const isGray = ([r, g, b]) => Math.max(r, g, b) - Math.min(r, g, b) <= 8;
    const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));

    const before = await pixels('#roulette-wheel canvas');
    expect(isGray(before.right) && isGray(before.left)).toBe(true);
    expect(before.right).not.toEqual(before.left); // dois tons: as vizinhas se distinguem

    await page.locator('#btn-girar').click();
    await expect(page.locator('#roulette-winner')).toBeVisible();
    // o canvas é lido sem o giro (quem gira é o CSS da roda): a fatia de cada um continua no mesmo lado
    const lit = await pixels('#roulette-wheel canvas.is-lit');
    const tv = await page.evaluate(() => getComputedStyle(document.body).getPropertyValue('--type-tv').trim());
    const winner = await page.locator('#roulette-winner .roulette-winner__name .sr-only').textContent();
    const [won, lost] = winner === 'Duna' ? ['right', 'left'] : ['left', 'right'];
    expect(lit[won]).toEqual(hex(tv));
    expect(isGray(lit[lost])).toBe(true);
    expect(Math.max(...lit[lost])).toBeLessThan(Math.max(...before[lost])); // a perdedora escurece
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

// Pedido do usuário (2026-11-12): um "x" para apagar tudo o que foi escrito, na busca e na Roleta
test.describe('x para limpar o campo', () => {
  for (const [name, id, open] of [['busca do Início', '#direct-search', null], ['Roleta', '#roulette-input', '#tab-mode-roulette']]) {
    test(`${name}: aparece com texto, apaga, fecha as sugestões e devolve o foco`, async ({ page }) => {
      await enterAsGuest(page);
      if (open) await page.locator(open).click();
      const input = page.locator(id);
      const clear = page.locator(`[data-action="clearInput"][data-arg="${id.slice(1)}"]`);
      await expect(clear).toBeHidden();
      await input.pressSequentially('Fil');
      await expect(listbox(page)).toBeVisible();
      await expect(clear).toBeVisible();
      // o texto não passa por baixo do x
      const [inputBox, clearBox] = await Promise.all([input.boundingBox(), clear.boundingBox()]);
      const padRight = await input.evaluate(el => parseFloat(getComputedStyle(el).paddingRight));
      expect(inputBox.x + inputBox.width - padRight).toBeLessThanOrEqual(clearBox.x + 1);
      await clear.click();
      await expect(input).toHaveValue('');
      await expect(input).toBeFocused();
      await expect(listbox(page)).toBeHidden();
      await expect(clear).toBeHidden();
    });
  }
});

// Achado no print (2026-11-12): no celular, "O Senhor dos Anéis: …" cortava e as três partes ficavam iguais
test('nome comprido da sugestão quebra linha em vez de cortar', async ({ page }) => {
  await page.route(/\/tmdb\/search\/movie/, route => route.fulfill({ json: { results: [
    { id: 120, title: 'O Senhor dos Anéis: A Sociedade do Anel', poster_path: '/a.jpg', release_date: '2001-12-18', vote_count: 9 },
  ] } }));
  await page.setViewportSize({ width: 390, height: 844 });
  await enterAsGuest(page);
  await page.locator('#direct-search').pressSequentially('senhor');
  const name = listbox(page).locator('.title-suggest__name').first();
  await expect(name).toBeVisible();
  expect(await name.evaluate(el => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight + 1)).toBe(true);
  await expect(name).toHaveText('O Senhor dos Anéis: A Sociedade do Anel');
});
