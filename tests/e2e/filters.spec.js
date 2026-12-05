// Etapa 4 do redesign: filtros em pílulas, "Mais filtros" e busca no alto do Início
import { test, expect, enterAsGuest, lastDiscover, openFilterPanel, openMoreFilters, pickChip, guestReady, showReleases, showTop10 } from './support/app.js';

const chips = (page, id) => page.locator(`.chip-group[data-chips-for="${id}"] .chip`);
const chip = (page, id, value) => page.locator(`.chip-group[data-chips-for="${id}"] .chip[data-value="${value}"]`);

test.describe('filtros em pílulas', () => {
  test('tocar escolhe, tocar de novo volta para "Todos"; o valor vale no sorteio', async ({ page, tmdbUrls }) => {
    await enterAsGuest(page);
    await openFilterPanel(page, 'input-genero');
    await expect(page.locator('#input-genero')).toBeHidden(); // o select só guarda o valor
    await expect(chip(page, 'input-genero', '')).toHaveAttribute('aria-checked', 'true');

    await chip(page, 'input-genero', '27').click();
    await expect(chip(page, 'input-genero', '27')).toHaveAttribute('aria-checked', 'true');
    await expect(chip(page, 'input-genero', '')).toHaveAttribute('aria-checked', 'false');
    await expect(page.locator('#input-genero')).toHaveValue('27');
    await expect(page).toHaveURL(/genero=27/);

    await showTop10(page);
    await expect(page.locator('.result-item').first()).toBeVisible();
    expect(lastDiscover(tmdbUrls).searchParams.get('with_genres')).toBe('27');

    await pickChip(page, 'input-genero', '27'); // a lista abriu fora da fileira e fechou o painel
    await expect(page.locator('#input-genero')).toHaveValue('');
    await expect(chip(page, 'input-genero', '')).toHaveAttribute('aria-checked', 'true');
  });

  test('gênero e clima se excluem também nas pílulas', async ({ page }) => {
    await enterAsGuest(page);
    await pickChip(page, 'input-genero', '28');
    await pickChip(page, 'input-mood', 'chorar');
    await expect(chip(page, 'input-mood', 'chorar')).toHaveAttribute('aria-checked', 'true');
    await expect(chip(page, 'input-genero', '')).toHaveAttribute('aria-checked', 'true');
  });

  test('"Ver todos" mostra o resto dos gêneros; o escolhido fica à vista mesmo recolhido', async ({ page }) => {
    await page.goto('/?genero=37'); // Faroeste não está entre os de cara
    await guestReady(page);
    await openFilterPanel(page, 'input-genero');
    await expect(chip(page, 'input-genero', '37')).toHaveAttribute('aria-checked', 'true');
    await expect(chips(page, 'input-genero')).toHaveCount(11); // Todos + 8 + Natal + Faroeste

    const more = page.locator('[data-chips-expand]');
    await expect(more).toHaveText('Ver todos (+8)');
    await more.click();
    await expect(chips(page, 'input-genero')).toHaveCount(19);
    await expect(page.locator('[data-chips-expand]')).toHaveText('Ver menos');
    await expect(page.locator('[data-chips-expand]')).toBeFocused();
  });

  test('pelo teclado: as setas andam entre as pílulas e escolhem', async ({ page }) => {
    await enterAsGuest(page);
    await openFilterPanel(page, 'duration-select');
    await chip(page, 'duration-select', '').focus();
    await page.keyboard.press('ArrowRight');
    await expect(chip(page, 'duration-select', 'short')).toBeFocused();
    await expect(page.locator('#duration-select')).toHaveValue('short');
    await expect(chip(page, 'duration-select', 'short')).toHaveAttribute('tabindex', '0');
  });

  test('onde assistir mostra os logos dos serviços; sem a lista do TMDB, os nomes', async ({ page }) => {
    await page.route(/\/functions\/v1\/tmdb\/watch\/providers\/movie/, route => route.fulfill({
      contentType: 'application/json',
      json: { results: [{ provider_id: 8, provider_name: 'Netflix', logo_path: '/netflix.jpg' }] },
    }));
    await enterAsGuest(page);
    await openFilterPanel(page, 'input-provider');
    const netflix = chip(page, 'input-provider', '8');
    await expect(netflix).toHaveAttribute('aria-label', 'Netflix');
    await expect(netflix.locator('img')).toHaveAttribute('src', /\/netflix\.jpg$/);
    await expect(chip(page, 'input-provider', '119')).toHaveText('Prime Video'); // sem logo na lista: o nome
    await netflix.click();
    await expect(page.locator('#input-provider')).toHaveValue('8');
  });

  test('Natal pede a palavra-chave de Natal ao TMDB', async ({ page, tmdbUrls }) => {
    await enterAsGuest(page);
    await pickChip(page, 'input-genero', 'natal');
    await expect(page).toHaveURL(/genero=natal/);
    await showTop10(page);
    await expect(page.locator('.result-item').first()).toBeVisible();
    const url = lastDiscover(tmdbUrls);
    expect(url.searchParams.get('with_keywords')).toBe('207317');
    expect(url.searchParams.has('with_genres')).toBe(false);
  });
});

// Parte B (2026-12-05): os passos ① ② e o cartão "Filtros" saem; tipo, filtros e Sortear ficam
// numa fileira de pílulas, como no O que jogar. Cada filtro abre um painel com as fichas dele.
test.describe('fileira de filtros', () => {
  // 2026-12-05, depois de ver: tipo e Sortear "soltos" na fileira. O tipo vira abas acima da busca
  // e o Sortear fica ao lado da busca; a fileira fica só com filtros
  test('abas de tipo acima da busca, Sortear ao lado dela e a fileira só com filtros', async ({ page }) => {
    await enterAsGuest(page);
    const box = sel => page.locator(sel).boundingBox();
    const [movie, dorama, search, draw, genre, more] = await Promise.all(['#btn-movie', '#btn-dorama', '#direct-search', '#btn-sortear', '#filter-genre', '#filter-more'].map(box));
    expect(movie.y + movie.height).toBeLessThanOrEqual(search.y); // abas em cima da busca
    expect(Math.round(dorama.y)).toBe(Math.round(movie.y));
    expect(Math.abs((draw.y + draw.height / 2) - (search.y + search.height / 2))).toBeLessThan(2); // mesma linha da busca
    expect(draw.x).toBeGreaterThan(search.x + search.width);
    expect(Math.round(more.y)).toBe(Math.round(genre.y));
    expect(genre.y).toBeGreaterThan(search.y + search.height);
    await expect(page.locator('.filter-bar #btn-movie, .filter-bar #btn-sortear')).toHaveCount(0);
    await expect(page.locator('#view-discover .badge-num')).toHaveCount(0);
  });

  test('tocar num filtro abre as fichas dele logo embaixo; a pílula mostra o escolhido', async ({ page }) => {
    await enterAsGuest(page);
    const pill = page.locator('#filter-genre');
    const panel = page.locator('#panel-genre');
    await expect(pill).toHaveAttribute('aria-expanded', 'false');
    await expect(panel).toBeHidden();
    await pill.click();
    await expect(pill).toHaveAttribute('aria-expanded', 'true');
    await expect(panel).toBeVisible();
    const [row, box] = [await pill.boundingBox(), await panel.boundingBox()];
    expect(box.y).toBeGreaterThanOrEqual(row.y + row.height); // embaixo da fileira

    await chip(page, 'input-genero', '27').click();
    await expect(pill).toContainText('Terror');
    await expect(pill).toHaveClass(/is-active/);
    await pill.click(); // de novo: fecha
    await expect(panel).toBeHidden();
    await expect(pill).toContainText('Terror');
  });

  test('um painel por vez; Esc fecha e devolve o foco à pílula', async ({ page }) => {
    await enterAsGuest(page);
    await page.locator('#filter-genre').click();
    await page.locator('#filter-duration').click();
    await expect(page.locator('#panel-genre')).toBeHidden();
    await expect(page.locator('#panel-duration')).toBeVisible();
    await chip(page, 'duration-select', 'short').focus();
    await page.keyboard.press('Escape');
    await expect(page.locator('#panel-duration')).toBeHidden();
    await expect(page.locator('#filter-duration')).toBeFocused();
    await expect(page.locator('#filter-duration')).toHaveAttribute('aria-expanded', 'false');
  });

  test('tocar fora fecha o painel', async ({ page }) => {
    await enterAsGuest(page);
    await page.locator('#filter-provider').click();
    await expect(page.locator('#panel-provider')).toBeVisible();
    await page.locator('#direct-search').click();
    await expect(page.locator('#panel-provider')).toBeHidden();
  });

  test('"+ filtros" tem clima, nota, ator, parecido, país e ano; o número de ativos fica na pílula', async ({ page }) => {
    await enterAsGuest(page);
    const count = page.locator('#more-filters-count');
    await expect(count).toBeHidden();
    await openMoreFilters(page);
    for (const id of ['input-mood', 'input-rating']) await expect(chip(page, id, '')).toBeVisible();
    for (const id of ['#actor-input', '#input-similar', '#input-country', '#year-from']) await expect(page.locator(id)).toBeVisible();
    await chip(page, 'input-rating', '7').click();
    await page.locator('#input-country').selectOption('JP');
    await page.locator('#year-from').fill('1990');
    await expect(count).toHaveText('3');
    await page.locator('#filter-more').click(); // fecha: o número continua à vista
    await expect(count).toBeVisible();
  });

  test('link com país marca "+ filtros"', async ({ page }) => {
    await page.goto('/?pais=JP');
    await guestReady(page);
    await expect(page.locator('#more-filters-count')).toHaveText('1');
    await openMoreFilters(page);
    await expect(page.locator('#input-country')).toHaveValue('JP');
  });

  test('link com pessoa mostra a pílula dela, conta como filtro e tirar limpa o link', async ({ page }) => {
    await page.goto('/?pessoa=31&pessoaNome=Tom%20Hanks');
    await guestReady(page);
    await expect(page.locator('#more-filters-count')).toHaveText('1');
    await openMoreFilters(page);
    await expect(page.locator('#selected-person')).toBeVisible();
    await expect(page.locator('#person-name')).toHaveText('Tom Hanks');

    await page.locator('#selected-person').click();
    await expect(page.locator('#selected-person')).toBeHidden();
    await expect(page.locator('#more-filters-count')).toBeHidden();
    await expect(page).not.toHaveURL(/pessoa/);
  });

  test('no celular, a fileira não empurra a página e o Sortear fica só na barra de baixo', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await enterAsGuest(page);
    await expect(page.locator('#btn-sortear')).toBeHidden();
    await expect(page.locator('#nav-sortear')).toBeVisible();
    const row = page.locator('.filter-bar');
    await row.evaluate(el => { el.scrollLeft = el.scrollWidth; }); // se não couber, rola de lado
    await expect(page.locator('#filter-more')).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.locator('#filter-more').click();
    const panel = await page.locator('#more-filters').boundingBox();
    expect(panel.x).toBeGreaterThanOrEqual(0);
    expect(panel.x + panel.width).toBeLessThanOrEqual(390);
  });
});

test.describe('busca no alto do Início', () => {
  test('a busca vem antes dos filtros, com os resultados logo abaixo dela', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await enterAsGuest(page);
    await expect(page.locator('#direct-search')).toBeInViewport();
    await page.locator('#direct-search').fill('filme');
    await page.locator('#direct-search').press('Enter');
    const first = page.locator('#results-area .result-item').first();
    await expect(first).toBeVisible();
    const search = await page.locator('#direct-search').boundingBox();
    const result = await first.boundingBox();
    const filters = await page.locator('.filter-bar').boundingBox();
    expect(result.y).toBeGreaterThan(search.y);
    expect(result.y).toBeLessThan(filters.y); // logo abaixo da busca, não no fim da página
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

    await page.locator('#results-close').click();
    await expect(page.locator('#results-area')).toBeEmpty();
    await expect(page.locator('#results-close')).toBeHidden();
    await expect(page.locator('#direct-search')).toBeFocused();
  });
});

// Parte B (2026-12-05): as pílulas Top 10 e Lançamentos viram fileiras de pôsteres depois dos filtros
test.describe('fileiras Em alta e Lançamentos', () => {
  test('carregam sozinhas, depois dos filtros, e Em alta vem numerada', async ({ page }) => {
    await enterAsGuest(page);
    await showTop10(page);
    await showReleases(page);
    const trending = page.locator('#trending-row .result-item');
    await expect(trending.first().locator('.result-rank')).toHaveText('1º');
    await expect(page.locator('#releases-row .result-item').first()).toBeVisible();
    await expect(page.locator('#btn-top10')).toHaveCount(0);
    const [bar, top, rel, fun] = await Promise.all(['.filter-bar', '#trending-row', '#releases-row', '.fun-modes']
      .map(sel => page.locator(sel).boundingBox()));
    expect(top.y).toBeGreaterThan(bar.y);
    expect(rel.y).toBeGreaterThan(top.y);
    expect(fun.y).toBeGreaterThan(rel.y);
    await trending.first().click();
    await expect(page.locator('#modal-resultado')).toBeVisible();
  });

  test('mudar o tipo ou um filtro refaz as fileiras', async ({ page, tmdbUrls }) => {
    await enterAsGuest(page);
    await showTop10(page);
    await page.locator('#btn-tv').click();
    await showTop10(page);
    await expect.poll(() => lastDiscover(tmdbUrls).pathname).toContain('/discover/tv');
    await expect(page.locator('#trending-row .result-item').first()).toHaveAttribute('data-media', 'tv');
    await pickChip(page, 'input-genero', '27');
    await showReleases(page);
    await expect.poll(() => tmdbUrls.some(u => u.pathname.endsWith('/discover/tv') && u.searchParams.get('with_genres') === '27' && u.searchParams.has('first_air_date.gte'))).toBe(true);
  });

  test('"Ver tudo" abre a lista inteira em grade; "Ver menos" volta à fileira', async ({ page }) => {
    await enterAsGuest(page);
    await showTop10(page);
    const more = page.locator('#trending-row .home-row__more');
    // offsetTop: a posição no layout, sem a subida de 8px da entrada dos pôsteres
    const tops = () => page.locator('#trending-row .home-row__list > li').evaluateAll(els => new Set(els.map(e => e.offsetTop)).size);
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await tops()).toBe(1); // uma fileira só, que rola de lado
    await more.click();
    await expect(more).toHaveAttribute('aria-expanded', 'true');
    await expect(more).toHaveText('Ver menos');
    expect(await tops()).toBeGreaterThan(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await more.click();
    await expect(more).toHaveText('Ver tudo');
    expect(await tops()).toBe(1);
  });

  // 2026-12-05, achados do usuário: barra de rolagem à vista; ao passar o mouse, o pôster crescia
  // cortado e aparecia uma barra de rolagem vertical no canto
  test('no computador, 5 pôsteres inteiros por vez, setas que passam 5 e nenhuma barra de rolagem', async ({ page }) => {
    await page.route('**/functions/v1/tmdb/discover/**', route => route.fulfill({ json: { results:
      Array.from({ length: 12 }, (_, i) => ({ id: i + 1, title: `Filme ${i + 1}`, poster_path: `/${i + 1}.jpg`, vote_average: 7, release_date: '2020-01-01' })) } }));
    await enterAsGuest(page);
    await showTop10(page);
    const list = page.locator('#trending-list');
    const shown = () => list.evaluate(el => {
      const box = el.getBoundingClientRect();
      return [...el.children].filter(li => { const r = li.getBoundingClientRect(); return r.left >= box.left - 1 && r.right <= box.right + 1; })
        .map(li => li.querySelector('.result-item__name').textContent);
    });
    const bars = () => list.evaluate(el => [el.offsetHeight - el.clientHeight, el.scrollHeight - el.clientHeight]);
    expect(await shown()).toEqual(['Filme 1', 'Filme 2', 'Filme 3', 'Filme 4', 'Filme 5']);
    expect(await bars()).toEqual([0, 0]);

    const [prev, next] = [page.locator('#trending-row .home-row__prev'), page.locator('#trending-row .home-row__next')];
    await expect(prev).toBeDisabled();
    await next.click();
    await expect.poll(shown).toEqual(['Filme 6', 'Filme 7', 'Filme 8', 'Filme 9', 'Filme 10']);
    await next.click();
    await expect.poll(shown).toEqual(['Filme 8', 'Filme 9', 'Filme 10', 'Filme 11', 'Filme 12']); // o fim: os 5 últimos
    await expect(next).toBeDisabled();
    await prev.click();
    await expect(prev).toBeEnabled();

    // Passar o mouse: o pôster cresce inteiro, sem cortar e sem barra nova
    await prev.click();
    await expect.poll(shown).toEqual(['Filme 1', 'Filme 2', 'Filme 3', 'Filme 4', 'Filme 5']);
    const first = list.locator('.result-item').first();
    const fbox = await first.boundingBox();
    await page.mouse.move(fbox.x + 10, fbox.y + 10);
    await page.mouse.move(fbox.x + 20, fbox.y + 20);
    await expect(first).toHaveClass(/is-tilting/);
    await page.waitForTimeout(300);
    expect(await bars()).toEqual([0, 0]);
    const clipped = await list.evaluate(el => {
      const box = el.getBoundingClientRect();
      const r = el.querySelector('.result-item').getBoundingClientRect();
      return r.left < box.left || r.top < box.top || r.bottom > box.bottom;
    });
    expect(clipped).toBe(false);
  });

  test('no celular, arrastar de lado, sem barra e sem setas', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await enterAsGuest(page);
    await showTop10(page);
    const list = page.locator('#trending-list');
    expect(await list.evaluate(el => el.offsetHeight - el.clientHeight)).toBe(0);
    await expect(page.locator('#trending-row .home-row__next')).toBeHidden();
  });

  // 2026-12-05, achado do usuário: aberta, a grade tinha 7 por linha; tem de seguir a fileira, 5 por linha
  test('"Ver tudo" no computador: 5 por linha, do mesmo tamanho da fileira', async ({ page }) => {
    await page.route('**/functions/v1/tmdb/discover/**', route => route.fulfill({ json: { results:
      Array.from({ length: 12 }, (_, i) => ({ id: i + 1, title: `Filme ${i + 1}`, poster_path: `/${i + 1}.jpg`, vote_average: 7, release_date: '2020-01-01' })) } }));
    await enterAsGuest(page);
    await showTop10(page);
    const items = page.locator('#trending-list > li');
    const before = await items.first().evaluate(el => el.getBoundingClientRect().width);
    await page.locator('#trending-row .home-row__more').click();
    const perRow = await items.evaluateAll(els => els.filter(el => el.offsetTop === els[0].offsetTop).length);
    expect(perRow).toBe(5);
    const after = await items.first().evaluate(el => el.getBoundingClientRect().width);
    expect(Math.abs(after - before)).toBeLessThan(2);
  });

  test('sem conexão com o TMDB, a fileira avisa em vez de ficar vazia', async ({ page }) => {
    await page.route('**/functions/v1/tmdb/discover/**', route => route.abort());
    await enterAsGuest(page);
    await showTop10(page);
    await expect(page.locator('#trending-row .home-row__empty')).toContainText('Não deu para carregar');
  });
});

// Repasse da etapa 4 (2026-11-11): defeitos achados na foto de hoje
test.describe('filtros: tudo à vista', () => {
  for (const [label, size] of [['celular', { width: 390, height: 844 }], ['computador', { width: 1280, height: 900 }]]) {
    // Clima e Onde assistir cortavam na borda ("Para cho…", logo do Disney+) sem como rolar com o mouse
    test(`no ${label}, clima e onde assistir ficam inteiros, sem fileira cortada`, async ({ page }) => {
      await page.setViewportSize(size);
      await enterAsGuest(page);
      for (const id of ['input-mood', 'input-provider']) {
        await openFilterPanel(page, id);
        const group = page.locator(`.chip-group[data-chips-for="${id}"]`);
        await expect(group.locator('.chip').first()).toBeVisible();
        const box = await group.boundingBox();
        for (const c of await group.locator('.chip').all()) {
          const b = await c.boundingBox();
          expect(b.x + b.width).toBeLessThanOrEqual(box.x + box.width + 1);
        }
      }
    });
  }

  // "Com qual ator/diretor? (Ex: Wagne…" — o texto de exemplo não cabia no campo
  test('no celular, o texto dos campos de "Mais filtros" cabe inteiro', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await enterAsGuest(page);
    await openMoreFilters(page);
    for (const id of ['#actor-input', '#input-similar']) {
      const fits = await page.locator(id).evaluate(el => {
        const cs = getComputedStyle(el);
        const ctx = document.createElement('canvas').getContext('2d');
        ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
        const room = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
        return ctx.measureText(el.placeholder).width <= room;
      });
      expect(fits, id).toBe(true);
    }
  });
});

// Busca no celular: os pôsteres não diziam o nome (só passando o mouse) — dois "Batman" ficavam iguais
test('no celular, cada resultado mostra o nome e o ano', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await enterAsGuest(page);
  await page.locator('#direct-search').fill('filme');
  await page.locator('#direct-search').press('Enter');
  const first = page.locator('#results-area .result-item').first();
  await expect(first.locator('.result-item__name')).toBeVisible();
  await expect(first.locator('.result-item__name')).toHaveText('Filme Um');
  await expect(first.locator('.result-item__year')).toHaveText('2020');
});

// Repasse da etapa 4: nota mínima em pílulas e "Limpar filtros"
test.describe('nota mínima e limpar', () => {
  test('escolher "7+" vale no pedido ao TMDB, no link e no resumo', async ({ page, tmdbUrls }) => {
    await enterAsGuest(page);
    await openMoreFilters(page);
    await expect(chips(page, 'input-rating')).toHaveText(['Qualquer', '★ 6+', '★ 7+', '★ 8+']);
    await chip(page, 'input-rating', '7').click();
    await expect(page).toHaveURL(/nota=7/);
    await showTop10(page);
    await expect(page.locator('.result-item').first()).toBeVisible();
    expect(lastDiscover(tmdbUrls).searchParams.get('vote_average.gte')).toBe('7');
    await expect(page.locator('#more-filters-count')).toHaveText('1');
  });

  test('"Limpar filtros" aparece com algum ativo e volta tudo ao começo', async ({ page }) => {
    await enterAsGuest(page);
    const clear = page.getByRole('button', { name: 'Limpar filtros' });
    await expect(clear).toBeHidden();
    await pickChip(page, 'input-genero', '27');
    await pickChip(page, 'duration-select', 'short');
    await expect(clear).toBeVisible();
    await clear.click();
    await expect(page.locator('#input-genero')).toHaveValue('');
    await expect(page.locator('#duration-select')).toHaveValue('');
    await expect(page.locator('#filter-genre')).not.toHaveClass(/is-active/);
    await expect(page).not.toHaveURL(/genero=|duracao=/);
    await expect(clear).toBeHidden();
  });
});

// Achado do usuário (2026-11-12): em "Mais filtros", o contorno de foco do campo de ator saía cortado
// em cima (a sanfona corta o que sai da caixa para animar a altura)
test.describe('Mais filtros sem cortes', () => {
  test('o contorno do campo de ator e a lista de atores aparecem inteiros', async ({ page }) => {
    await page.route(/\/tmdb\/search\/person/, route => route.fulfill({ json: { results:
      Array.from({ length: 5 }, (_, i) => ({ id: i + 1, name: `Pessoa ${i + 1}`, profile_path: null })) } }));
    await enterAsGuest(page);
    await openMoreFilters(page);
    const input = page.locator('#actor-input');
    await input.click();
    // No meio da tela: rente à borda de cima, o recorte do print cairia fora da imagem
    await input.evaluate(el => el.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(500); // o painel termina de abrir
    const box = await input.boundingBox();
    // logo acima do campo, no meio: o contorno amarelo de foco (2 px, afastado 2 px) tem de estar lá
    const png = await page.screenshot({ clip: { x: Math.round(box.x + box.width / 2), y: Math.round(box.y) - 4, width: 1, height: 1 } });
    const [r, g, b] = await page.evaluate(async b64 => {
      const img = new Image(); img.src = `data:image/png;base64,${b64}`; await img.decode();
      const c = document.createElement('canvas'); c.width = c.height = 1;
      const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0);
      return [...ctx.getImageData(0, 0, 1, 1).data];
    }, png.toString('base64'));
    expect(r > 180 && g > 140 && b < 140, `cor acima do campo: ${r},${g},${b}`).toBe(true);

    await input.pressSequentially('pes');
    const last = page.locator('#actor-list .suggestion-item').last();
    await expect(last).toBeVisible();
    await last.scrollIntoViewIfNeeded(); // fora da tela não há o que achar no ponto
    const hit = await last.evaluate(el => {
      const r = el.getBoundingClientRect();
      const hitEl = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return el.contains(hitEl);
    });
    expect(hit).toBe(true);
  });
});
