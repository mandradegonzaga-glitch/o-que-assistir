import { test, expect, enterAsGuest, lastDiscover, pickChip, openMoreFilters, guestReady, showReleases, showTop10 } from './support/app.js';

test.describe('lançamentos e estreias', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(new Date(2026, 10, 6, 12, 0));
  });

  test('filmes: o que chegou ao streaming no Brasil nos últimos 45 dias, com os filtros', async ({ page, tmdbUrls }) => {
    await enterAsGuest(page);
    await pickChip(page, 'input-genero', '27');
    await showReleases(page);
    await expect(page.locator('#releases-note')).toHaveText('Chegaram ao streaming e ao aluguel nos últimos 45 dias');
    await expect(page.locator('#releases-row .result-item')).toHaveCount(5);
    const url = lastDiscover(tmdbUrls);
    expect(url.pathname).toMatch(/\/discover\/movie$/);
    expect(Object.fromEntries(['with_genres', 'release_date.gte', 'release_date.lte', 'with_release_type', 'region'].map(k => [k, url.searchParams.get(k)])))
      .toEqual({ with_genres: '27', 'release_date.gte': '2026-09-22', 'release_date.lte': '2026-11-06', with_release_type: '4', region: 'BR' });
  });

  test('doramas: os coreanos que estrearam nos últimos 60 dias', async ({ page, tmdbUrls }) => {
    await enterAsGuest(page);
    await page.locator('#btn-dorama').click();
    await showReleases(page);
    await expect(page.locator('#releases-note')).toHaveText('Doramas que estrearam nos últimos 60 dias');
    const url = lastDiscover(tmdbUrls);
    expect(url.searchParams.get('with_origin_country')).toBe('KR');
    expect(url.searchParams.get('first_air_date.gte')).toBe('2026-09-07');
  });

  test('sem nada no período, diz isso em vez de uma tela vazia', async ({ page }) => {
    await page.route('**/functions/v1/tmdb/discover/**', route => {
      const url = new URL(route.request().url());
      if (!url.searchParams.has('release_date.gte')) return route.fallback();
      return route.fulfill({ contentType: 'application/json', json: { results: [] } });
    });
    await enterAsGuest(page);
    await showReleases(page);
    await expect(page.locator('#releases-row .home-row__empty')).toHaveText('Nenhum lançamento com esses filtros nas últimas semanas');
    await expect(page.locator('#releases-note')).toBeEmpty(); // nada de "chegaram nos últimos dias" sobre uma fileira vazia
  });
});

const seedHistory = (page, list) => page.addInitScript(items => {
  if (!sessionStorage.getItem('__seeded')) {
    sessionStorage.setItem('__seeded', '1');
    localStorage.setItem('guest_history', JSON.stringify(items));
  }
}, list);

test.describe('surpreenda-me', () => {
  test('sorteia de um gênero que a pessoa nunca viu, só bem avaliados, e diz qual', async ({ page, tmdbUrls }) => {
    // Viu de tudo, menos Faroeste (37)
    const seen = [28, 12, 16, 35, 80, 99, 18, 10751, 14, 36, 27, 10402, 9648, 10749, 878, 53, 10752];
    await seedHistory(page, seen.map((g, i) => ({ id: 500 + i, title: `T${i}`, poster: '/t.jpg', type: 'movie', year: '2000', genres: [g] })));
    await enterAsGuest(page);
    await page.locator('#btn-surpresa').click();
    // A carta diz o motivo, vira e mostra o pôster antes de o título abrir
    const card = page.locator('#draw-stage .surprise-card');
    await expect(card.locator('.surprise-card__reason')).toContainText('Fora da sua zona de conforto');
    await expect(card.locator('.surprise-card__reason')).toContainText('Faroeste');
    await expect(card).not.toHaveClass(/is-flipped/);
    await expect(card).toHaveClass(/is-flipped/);
    await expect(card.locator('.surprise-card__back img')).toHaveCount(1);
    await expect(page.locator('#modal-resultado')).toBeVisible();
    await expect(page.locator('#draw-stage')).toBeHidden();
    const url = lastDiscover(tmdbUrls);
    expect(url.searchParams.get('with_genres')).toBe('37');
    expect(url.searchParams.get('vote_average.gte')).toBe('7');
    expect(url.searchParams.get('vote_count.gte')).toBe('300');
  });

  test('sem nada bom no gênero, tenta o próximo menos visto', async ({ page, tmdbUrls }) => {
    await page.route('**/functions/v1/tmdb/discover/**', route => {
      const url = new URL(route.request().url());
      if (url.searchParams.get('with_genres') !== '37') return route.fallback();
      tmdbUrls.push(url);
      return route.fulfill({ contentType: 'application/json', json: { results: [] } });
    });
    const seen = [28, 12, 16, 35, 80, 99, 18, 10751, 14, 36, 27, 10402, 9648, 10749, 878, 53];
    // Guerra (10752) visto uma vez, Faroeste nunca: Faroeste vazio → Guerra
    await seedHistory(page, [...seen, ...seen, 10752].map((g, i) => ({ id: 500 + i, title: `T${i}`, poster: '/t.jpg', type: 'movie', year: '2000', genres: [g] })));
    await enterAsGuest(page);
    await page.locator('#btn-surpresa').click();
    await expect(page.locator('.surprise-card__reason')).toContainText('Guerra');
  });

  test('o nome de gênero mais comprido cabe na carta, mesmo com a fonte reserva', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    const seen = [28, 12, 16, 35, 80, 18, 10751, 14, 36, 27, 10402, 9648, 10749, 878, 53, 10752, 37]; // menos Documentário
    await seedHistory(page, seen.map((g, i) => ({ id: 500 + i, title: `T${i}`, poster: '/t.jpg', type: 'movie', year: '2000', genres: [g] })));
    await enterAsGuest(page);
    await page.locator('#btn-surpresa').click();
    const genre = page.locator('.surprise-card__reason .ticket-back__brand');
    await expect(genre).toHaveText('Documentário');
    const room = await genre.evaluate(el => {
      const range = document.createRange();
      range.selectNodeContents(el);
      const text = range.getBoundingClientRect();
      const card = el.closest('.surprise-card').getBoundingClientRect();
      return Math.min(text.left - card.left, card.right - text.right);
    });
    expect(room).toBeGreaterThanOrEqual(6);
  });

  test('com "reduzir movimento" não há carta: o título abre direto e o aviso diz o gênero', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const seen = [28, 12, 16, 35, 80, 99, 18, 10751, 14, 36, 27, 10402, 9648, 10749, 878, 53, 10752];
    await seedHistory(page, seen.map((g, i) => ({ id: 500 + i, title: `T${i}`, poster: '/t.jpg', type: 'movie', year: '2000', genres: [g] })));
    await enterAsGuest(page);
    await page.locator('#btn-surpresa').click();
    await expect(page.locator('#modal-resultado')).toBeVisible();
    await expect(page.locator('#toast')).toHaveText('Fora da sua zona de conforto: Faroeste');
    await expect(page.locator('#draw-stage')).toHaveCount(0);
  });
});

test.describe('sessão às escuras', () => {
  const longOverview = name => `${name} é a história de alguém que precisa decidir, numa única noite, se conta a verdade para a família inteira.`;

  const blindItem = id => ({ id, title: `Filme ${id}`, overview: longOverview(`Filme ${id}`), poster_path: `/${id}.jpg`, vote_average: 8.456, vote_count: 900, release_date: '2021-05-01', genre_ids: [18], genres: [{ id: 18, name: 'Drama' }], runtime: 112 });
  test.beforeEach(async ({ page }) => {
    await page.route('**/functions/v1/tmdb/**', route => {
      const path = new URL(route.request().url()).pathname.replace(/^.*\/tmdb/, '');
      if (path.startsWith('/discover')) return route.fulfill({ contentType: 'application/json', json: { results: [1, 2, 3, 4].map(blindItem) } });
      const id = path.match(/^\/movie\/(\d+)$/)?.[1];
      if (id) return route.fulfill({ contentType: 'application/json', json: blindItem(Number(id)) });
      return route.fallback();
    });
  });

  test('mostra só sinopse, nota, duração, década e gêneros, com o título escondido; revelar abre o título', async ({ page }) => {
    await enterAsGuest(page);
    await page.locator('#btn-escuras').click();
    const modal = page.locator('#modal-blind');
    await expect(modal).toBeVisible();
    await expect(page.locator('#blind-title')).toHaveText('Um filme misterioso');
    await expect(page.locator('#blind-overview')).toHaveText(/^\[título\] é a história de alguém/);
    await expect(page.locator('#blind-rating')).toHaveText(/^★ \d,\d$/);
    await expect(page.locator('#blind-length')).toHaveText('1 h 52 min');
    await expect(page.locator('#blind-decade')).toHaveText('Anos 2020');
    await expect(page.locator('#blind-genres')).toHaveText('Drama');
    await expect(modal).not.toContainText(/Filme d/); // o nome do título; "Filmes" do resumo dos filtros pode
    await expect(modal.locator('img')).toHaveCount(0);

    await page.locator('#blind-reveal').click();
    await expect(modal).toBeHidden();
    // O eclipse fecha antes de o pôster e o nome aparecerem
    const eclipse = page.locator('#draw-stage .eclipse');
    await expect(eclipse).toHaveClass(/is-closing-in/);
    await expect(page.locator('.draw-stage__caption')).toBeEmpty();
    await expect(eclipse).toHaveClass(/is-open/);
    const name = await page.locator('.draw-stage__caption .sr-only').textContent();
    expect(name).toMatch(/^Filme \d$/);
    await expect(page.locator('#modal-resultado')).toBeVisible();
    await expect(page.locator('#m-title')).toHaveText(name);
    await expect(page.locator('#draw-stage')).toBeHidden();
  });

  test('"Outro às escuras" troca a sinopse sem fechar', async ({ page }) => {
    await enterAsGuest(page);
    await page.locator('#btn-escuras').click();
    await expect(page.locator('#modal-blind')).toBeVisible();
    await page.locator('#blind-another').click();
    await expect(page.locator('#modal-blind')).toBeVisible();
    await expect(page.locator('#blind-reveal')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.locator('#modal-blind')).toBeHidden();
  });
});

test.describe('filtro por país', () => {
  test('vale no sorteio, no Top 10 e nos lançamentos, e fica no link', async ({ page, tmdbUrls }) => {
    await enterAsGuest(page);
    await openMoreFilters(page);
    await page.locator('#input-country').selectOption('JP');
    await expect(page).toHaveURL(/[?&]pais=JP/);
    await showTop10(page);
    await expect(page.locator('#trending-row .result-item').first()).toBeVisible();
    expect(lastDiscover(tmdbUrls).searchParams.get('with_origin_country')).toBe('JP');
    await showReleases(page);
    await expect(page.locator('#releases-note')).toBeVisible();
    expect(lastDiscover(tmdbUrls).searchParams.get('with_origin_country')).toBe('JP');
    await page.locator('#btn-sortear').click();
    await expect(page.locator('#modal-resultado')).toBeVisible();
    expect(lastDiscover(tmdbUrls).searchParams.get('with_origin_country')).toBe('JP');
  });

  test('abre do link e, em Dorama, fica desligado com o aviso', async ({ page }) => {
    await page.goto('/?pais=FR');
    await guestReady(page);
    await openMoreFilters(page);
    await expect(page.locator('#input-country')).toHaveValue('FR');
    await expect(page.locator('#hint-country')).toBeHidden();
    await page.locator('#btn-dorama').click();
    await openMoreFilters(page); // as abas de tipo ficam fora da fileira: tocar nelas fecha o painel
    await expect(page.locator('#input-country')).toBeDisabled();
    await expect(page.locator('#hint-country')).toBeVisible();
    await expect(page.locator('#hint-country')).toHaveText('Doramas já são coreanos: o país não muda nada aqui.');
    await page.locator('#btn-movie').click();
    await expect(page.locator('#input-country')).toBeEnabled();
  });

  // Anime e Novela (2026-12-05) também já têm a origem deles: o país fica desligado, cada um com o seu aviso,
  // e as fileiras pedem a vitrine (anime: série japonesa de animação; novela: gênero Novela)
  test('em Animes e Novelas também fica desligado, e as fileiras pedem a vitrine', async ({ page, tmdbUrls }) => {
    await page.goto('/?pais=FR');
    await guestReady(page);
    await page.locator('#btn-anime').click();
    await openMoreFilters(page);
    await expect(page.locator('#input-country')).toBeDisabled();
    await expect(page.locator('#hint-country')).toHaveText('Animes já são japoneses: o país não muda nada aqui.');
    await expect.poll(() => tmdbUrls.some(u => u.pathname.endsWith('/discover/tv') && u.searchParams.get('with_origin_country') === 'JP'
      && u.searchParams.get('with_genres') === '16' && u.searchParams.get('sort_by') === 'popularity.desc')).toBe(true);
    await page.locator('#btn-novela').click();
    await openMoreFilters(page);
    await expect(page.locator('#hint-country')).toHaveText('Novelas já são brasileiras: o país não muda nada aqui.');
    await expect.poll(() => tmdbUrls.some(u => u.searchParams.get('with_genres') === '10766' && u.searchParams.get('sort_by') === 'popularity.desc')).toBe(true);
    await expect(page.locator('body')).toHaveAttribute('data-theme', 'novela');
  });
});

test.describe('cine-batalha', () => {
  const item = id => ({ id, title: `Lutador ${id}`, overview: 'x', poster_path: `/${id}.jpg`, vote_average: 7.5, vote_count: 900, release_date: '2015-01-01', genre_ids: [18] });

  test('8 títulos, 7 escolhas, e o campeão abre', async ({ page }) => {
    await page.route('**/functions/v1/tmdb/discover/**', route => route.fulfill({ contentType: 'application/json', json: { results: Array.from({ length: 10 }, (_, i) => item(i + 1)) } }));
    await enterAsGuest(page);
    await page.locator('#btn-batalha').click();
    const modal = page.locator('#modal-battle');
    await expect(modal).toBeVisible();
    await expect(page.locator('#battle-stage')).toHaveText('Quartas de final · duelo 1 de 4');
    const fighters = page.locator('#battle-arena .battle__fighter');
    await expect(fighters).toHaveCount(2);
    await expect(fighters.first()).toHaveAttribute('aria-label', /^Escolher Lutador \d+$/);

    const picked = [];
    for (let i = 0; i < 7; i++) {
      const side = i % 2;
      picked.push((await fighters.nth(side).getAttribute('aria-label')).replace('Escolher ', ''));
      await fighters.nth(side).click();
      if (i === 3) await expect(page.locator('#battle-stage')).toHaveText('Semifinal · duelo 1 de 2');
      if (i === 5) await expect(page.locator('#battle-stage')).toHaveText('Final');
    }
    await expect(page.locator('#battle-stage')).toHaveText('Campeão');
    await expect(page.locator('#battle-champion-name .sr-only')).toHaveText(picked.at(-1));
    // O caminho: um nome por fase, nunca o do próprio campeão
    const path = await page.locator('#battle-champion-path').textContent();
    expect(path).toMatch(/^Passou por Lutador \d+, Lutador \d+ e Lutador \d+$/);
    expect(path.match(/Lutador \d+/g)).not.toContain(picked.at(-1));
    await expect(page.locator('#battle-open')).toBeFocused();
    await expect(page.locator('#battle-track .bracket__duel.is-done')).toHaveCount(7);

    await page.locator('#battle-open').click();
    await expect(modal).toBeHidden();
    await expect(page.locator('#modal-resultado')).toBeVisible();
  });

  test('com 5 títulos vira batalha de 4; com menos, explica', async ({ page }) => {
    let count = 5;
    await page.route('**/functions/v1/tmdb/discover/**', route => route.fulfill({ contentType: 'application/json', json: { results: Array.from({ length: count }, (_, i) => item(i + 1)) } }));
    await enterAsGuest(page);
    await page.locator('#btn-batalha').click();
    await expect(page.locator('#battle-stage')).toHaveText('Semifinal · duelo 1 de 2');
    await page.keyboard.press('Escape');
    await expect(page.locator('#modal-battle')).toBeHidden();

    count = 3;
    await pickChip(page, 'input-genero', '27'); // outro endereço: o cache do TMDB não responde
    await page.locator('#btn-batalha').click();
    await expect(page.locator('#toast')).toHaveText('Poucos títulos com esses filtros para uma batalha. Tente tirar algum filtro.');
    await expect(page.locator('#modal-battle')).toBeHidden();
  });
});

test.describe('efeito 3D nos pôsteres', () => {
  test('inclina seguindo o mouse e volta ao sair', async ({ page }) => {
    await enterAsGuest(page);
    await showTop10(page);
    const poster = page.locator('#trending-row .result-item').first();
    await expect(poster).toBeVisible();
    await poster.scrollIntoViewIfNeeded(); // o mouse só passa por cima do que está na tela
    const box = await poster.boundingBox();
    await page.mouse.move(box.x + box.width * 0.9, box.y + box.height * 0.1);
    await page.mouse.move(box.x + box.width * 0.95, box.y + box.height * 0.05);
    await expect(poster).toHaveClass(/is-tilting/);
    const tilt = await poster.evaluate(el => [el.style.getPropertyValue('--tilt-x'), el.style.getPropertyValue('--tilt-y')].map(parseFloat));
    expect(tilt[0]).toBeGreaterThan(5); // em cima: inclina para trás
    expect(tilt[1]).toBeGreaterThan(5); // à direita
    expect(await poster.evaluate(el => getComputedStyle(el).transform)).toMatch(/^matrix3d/);
    // O brilho fica só sobre o pôster, como nas Indicações: sobre o nome virava uma faixa cinza (2026-12-09)
    const glare = await poster.evaluate(el => {
      const img = el.querySelector('img').getBoundingClientRect();
      const host = el.querySelector('.result-item__poster');
      return { onCard: getComputedStyle(el, '::after').content, onPoster: getComputedStyle(host, '::after').content,
        hostHeight: host.getBoundingClientRect().height, imgHeight: img.height };
    });
    expect(glare.onCard).toBe('none');
    expect(glare.onPoster).not.toBe('none');
    expect(Math.abs(glare.hostHeight - glare.imgHeight)).toBeLessThan(2);

    await page.mouse.move(5, 5);
    await expect(poster).not.toHaveClass(/is-tilting/);
  });

  test.describe('com "reduzir movimento"', () => {
    test.use({ reducedMotion: 'reduce' });
    test('não inclina', async ({ page }) => {
      await enterAsGuest(page);
      await showTop10(page);
      const poster = page.locator('#trending-row .result-item').first();
      await expect(poster).toBeVisible();
      const box = await poster.boundingBox();
      await page.mouse.move(box.x + 10, box.y + 10);
      await page.mouse.move(box.x + 20, box.y + 20);
      await page.waitForTimeout(200);
      await expect(poster).not.toHaveClass(/is-tilting/);
    });
  });
});

test.describe('como usar', () => {
  test('o ? do topo abre o guia com todos os tópicos fechados', async ({ page }) => {
    await enterAsGuest(page);
    await page.locator('#btn-help').click();
    const modal = page.locator('#modal-help');
    await expect(modal).toBeVisible();
    await expect(modal.locator('details.help__topic')).toHaveCount(13);
    await expect(modal.locator('details[open]')).toHaveCount(0);
    await modal.getByText('Match: decidir em dupla').click();
    await expect(modal.locator('#guia-match')).toHaveAttribute('open', '');
    await page.getByRole('button', { name: 'Entendi' }).click();
    await expect(modal).toBeHidden();
    await expect(page.locator('#btn-help')).toBeFocused();
  });

  test('"Como funcionam?" dos filtros abre direto no tópico dos filtros, e o rodapé também abre o guia', async ({ page }) => {
    await enterAsGuest(page);
    await openMoreFilters(page); // o "Como funcionam os filtros?" fica no fim do "+ filtros"
    await page.locator('[data-action="openHelp"][data-arg="guia-filtros"]').click();
    await expect(page.locator('#guia-filtros')).toHaveAttribute('open', '');
    await expect(page.locator('#modal-help details[open]')).toHaveCount(1);
    await expect(page.locator('#guia-filtros summary')).toBeFocused();
    await expect(page.locator('#guia-filtros')).toContainText('Os filtros valem para tudo');
    await page.keyboard.press('Escape');
    await expect(page.locator('#modal-help')).toBeHidden();

    await page.locator('.site-footer [data-action="openHelp"]').click();
    await expect(page.locator('#modal-help')).toBeVisible();
  });

  test('a batalha diz quais filtros estão valendo', async ({ page }) => {
    await page.route('**/functions/v1/tmdb/discover/**', route => route.fulfill({ contentType: 'application/json', json: { results: Array.from({ length: 8 }, (_, i) => ({ id: i + 1, title: `L${i}`, poster_path: `/${i}.jpg`, vote_average: 7, release_date: '2015-01-01' })) } }));
    await enterAsGuest(page);
    await page.locator('#btn-batalha').click();
    await expect(page.locator('#battle-filters')).toHaveText('Filmes · todos os gêneros');
    await page.keyboard.press('Escape');
    await expect(page.locator('#modal-battle')).toBeHidden();
    await pickChip(page, 'input-genero', '27');
    await openMoreFilters(page);
    await page.locator('#input-country').selectOption('JP');
    await page.locator('#year-from').fill('1990');
    await page.locator('#btn-batalha').click();
    await expect(page.locator('#battle-filters')).toHaveText('Filmes · Terror · Japão · desde 1990');
  });
});

test('no celular estreito o ? sai do topo, e o guia continua no rodapé', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 700 });
  await enterAsGuest(page);
  await expect(page.locator('#btn-help')).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  // O avatar fica inteiro e o logo não é cortado em nenhuma largura de celular (antes o avatar ficava com ~6px)
  for (const width of [320, 345, 360, 390, 430, 441, 480]) {
    await page.setViewportSize({ width, height: 700 });
    const m = await page.evaluate(() => {
      const h = document.querySelector('.logo h1');
      return { over: document.documentElement.scrollWidth - document.documentElement.clientWidth, avatar: document.querySelector('#user-avatar').getBoundingClientRect().width, clip: h.scrollWidth - h.getBoundingClientRect().width };
    });
    expect(m.over, `${width}px`).toBe(0);
    expect(m.avatar, `${width}px`).toBe(36);
    expect(m.clip, `${width}px`).toBeLessThanOrEqual(1);
  }
  await page.setViewportSize({ width: 360, height: 700 });
  await page.locator('.site-footer [data-action="openHelp"]').click();
  await expect(page.locator('#modal-help')).toBeVisible();
});

test.describe('cine-batalha: sinopse', () => {
  const item = id => ({ id, title: `Lutador ${id}`, overview: `Sinopse do lutador ${id}, que enfrenta tudo.`, poster_path: `/${id}.jpg`, vote_average: 7.5, release_date: '2015-01-01' });
  const routeBattle = page => page.route('**/functions/v1/tmdb/discover/**', route => route.fulfill({ contentType: 'application/json', json: { results: Array.from({ length: 8 }, (_, i) => item(i + 1)) } }));
  const opacity = loc => loc.evaluate(el => Number(getComputedStyle(el).opacity));

  test('com mouse: passar por cima mostra a sinopse, sem votar; o botão "Sinopse" nem aparece', async ({ page }) => {
    await routeBattle(page);
    await enterAsGuest(page);
    await page.locator('#btn-batalha').click();
    const left = page.locator('#battle-arena .battle__fighter').first();
    const synopsis = left.locator('.battle__synopsis');
    await expect(synopsis).toHaveText(/^Sinopse do lutador \d+, que enfrenta tudo\.$/);
    await expect(left).toHaveAttribute('aria-describedby', 'battle-synopsis-0');
    await expect(page.locator('#battle-arena .battle__info').first()).toBeHidden();
    expect(await opacity(synopsis)).toBe(0);
    await left.hover();
    await expect.poll(() => opacity(synopsis)).toBe(1);
    await expect(page.locator('#battle-stage')).toHaveText('Quartas de final · duelo 1 de 4');
  });

  test.describe('no celular (toque)', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

    test('"Sinopse" mostra e esconde sem votar; tocar no pôster vota', async ({ page }) => {
      await routeBattle(page);
      await enterAsGuest(page);
      await page.locator('#btn-batalha').tap();
      const info = page.locator('#battle-arena .battle__info').first();
      const synopsis = page.locator('#battle-synopsis-0');
      await expect(info).toBeVisible();
      await expect(info).toHaveAttribute('aria-expanded', 'false');
      await expect(info).toHaveAttribute('aria-controls', 'battle-synopsis-0');

      await info.tap();
      await expect(info).toHaveAttribute('aria-expanded', 'true');
      await expect(info).toHaveText('Esconder');
      await expect.poll(() => opacity(synopsis)).toBe(1);
      await expect(page.locator('#battle-stage')).toHaveText('Quartas de final · duelo 1 de 4'); // não votou

      await info.tap();
      await expect(info).toHaveText('Sinopse');
      await expect.poll(() => opacity(synopsis)).toBe(0);

      await page.locator('#battle-arena .battle__fighter').first().tap();
      await expect(page.locator('#battle-stage')).toHaveText('Quartas de final · duelo 2 de 4');
      await expect(page.locator('#battle-arena .battle__info').first()).toHaveAttribute('aria-expanded', 'false'); // nova dupla começa fechada
    });
  });
});

test.describe('cine-batalha: trilha e voltar', () => {
  const item = id => ({ id, title: `Lutador ${id}`, overview: 'x', poster_path: `/${id}.jpg`, vote_average: 7.5, release_date: '2015-01-01' });
  const marks = page => page.locator('#battle-track .bracket__duel').evaluateAll(els => els.map(e => e.className.replace('bracket__duel is-', '')));
  const slots = (page, stage) => page.locator('#battle-track .bracket__stage').nth(stage).locator('.bracket__slot');
  const pair = page => page.locator('#battle-arena .battle__name').allTextContents();

  test.beforeEach(async ({ page }) => {
    await page.route('**/functions/v1/tmdb/discover/**', route => route.fulfill({ contentType: 'application/json', json: { results: Array.from({ length: 8 }, (_, i) => item(i + 1)) } }));
    await enterAsGuest(page);
    await page.locator('#btn-batalha').click();
    await expect(page.locator('#modal-battle')).toBeVisible();
  });

  test('a chave mostra as três fases e acompanha cada duelo', async ({ page }) => {
    await expect(page.locator('#battle-track .bracket__label')).toHaveText(['Quartas', 'Semi', 'Final']);
    expect(await marks(page)).toEqual(['current', 'todo', 'todo', 'todo', 'todo', 'todo', 'todo']);
    for (let i = 0; i < 3; i++) await page.locator('#battle-arena .battle__fighter').first().click();
    await expect(page.locator('#battle-stage')).toHaveText('Quartas de final · duelo 4 de 4');
    expect(await marks(page)).toEqual(['done', 'done', 'done', 'current', 'todo', 'todo', 'todo']);
    await page.locator('#battle-arena .battle__fighter').first().click();
    await expect(page.locator('#battle-stage')).toHaveText('Semifinal · duelo 1 de 2');
    await expect(page.locator('#battle-track .bracket__stage.is-active .bracket__label')).toHaveText('Semi');
  });

  test('com o mouse parado depois do voto, a dupla nova aparece sem a sinopse por cima; mexer mostra', async ({ page }) => {
    await page.locator('#battle-arena .battle__fighter').first().click();
    await expect(page.locator('#battle-stage')).toHaveText('Quartas de final · duelo 2 de 4');
    await page.locator('#battle-arena').evaluate(el => Promise.all(el.getAnimations({ subtree: true }).map(a => a.finished)));
    const synopsis = page.locator('#battle-synopsis-0');
    await expect(synopsis).toHaveCSS('opacity', '0');
    await expect(page.locator('.battle__vs')).toHaveCSS('opacity', '1');
    const box = await page.locator('#battle-arena .battle__fighter').first().boundingBox();
    await page.mouse.move(box.x + 40, box.y + 60);
    await expect(synopsis).toHaveCSS('opacity', '1');
  });

  test('no computador de 720 px de altura, a dupla e o campeão cabem sem rolar', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    const panel = page.locator('#modal-battle .battle');
    expect(await panel.evaluate(el => el.scrollHeight)).toBeLessThanOrEqual(720);
    for (let i = 0; i < 7; i++) await page.locator('#battle-arena .battle__fighter').first().click();
    await expect(page.locator('#battle-stage')).toHaveText('Campeão');
    expect(await panel.evaluate(el => el.scrollHeight)).toBeLessThanOrEqual(720);
  });

  test('quem vence sobe na chave, quem perde apaga, e "Voltar" devolve o "?"', async ({ page }) => {
    await expect(slots(page, 0).locator('img')).toHaveCount(8);
    await expect(slots(page, 1)).toHaveText(['?', '?', '?', '?']);
    const poster = await page.locator('#battle-arena .battle__fighter img').nth(1).getAttribute('src');
    await page.locator('#battle-arena .battle__fighter').nth(1).click();
    const up = slots(page, 1).first().locator('img');
    await expect(up).toHaveAttribute('src', new RegExp(`/w92${poster.match(/\/[^/]+$/)[0].replace('.', '\\.')}$`));
    await expect(up).toHaveCSS('opacity', '1'); // o voo chegou
    await expect(page.locator('.save-flight, .battle__ghost')).toHaveCount(0);
    await expect(page.locator('#battle-track .bracket__cell').nth(0)).toHaveClass(/is-lost/);
    await expect(page.locator('#battle-track .bracket__cell').nth(1)).toHaveClass(/is-won/);

    await page.locator('#battle-undo').click();
    await expect(slots(page, 1)).toHaveText(['?', '?', '?', '?']);
    await expect(page.locator('#battle-track .is-won, #battle-track .is-lost')).toHaveCount(0);
  });

  test('votar sem esperar a animação vale: 7 toques seguidos chegam ao campeão', async ({ page }) => {
    await page.evaluate(() => {
      for (let i = 0; i < 7; i++) document.querySelector('#battle-arena .battle__fighter').click();
    });
    await expect(page.locator('#battle-stage')).toHaveText('Campeão');
    await expect(page.locator('.save-flight, .battle__ghost')).toHaveCount(0);
    await expect(page.locator('#battle-champion-img')).toHaveCSS('opacity', '1');
    await expect(page.locator('#battle-track .is-landing')).toHaveCount(0);
  });

  for (const [name, size] of [['celular', { width: 390, height: 844 }], ['computador', { width: 1280, height: 720 }]]) {
    test(`no ${name}: a linha sai do meio do duelo, o VS fica na emenda e nada passa da janela`, async ({ page }) => {
      await page.setViewportSize(size);
      await page.locator('#battle-arena .battle__fighter').first().click();
      await expect(page.locator('.save-flight')).toHaveCount(0);
      await page.locator('#modal-battle .battle').evaluate(el => Promise.all(el.getAnimations({ subtree: true }).map(a => a.finished)));
      const m = await page.evaluate(() => {
        const box = el => el.getBoundingClientRect();
        const mid = r => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
        const stages = [...document.querySelectorAll('.bracket__stage')];
        const off = stages.slice(0, -1).flatMap((stage, s) => [...stage.querySelectorAll('.bracket__duel')]
          .map((duel, d) => Math.abs(mid(box(duel)).x - mid(box(stages[s + 1].querySelectorAll('.bracket__slot')[d])).x)));
        const [a, b] = [...document.querySelectorAll('.battle__poster')].map(box);
        const vs = mid(box(document.querySelector('.battle__vs')));
        const panel = document.querySelector('#modal-battle .battle');
        return {
          worstLine: Math.max(...off),
          vsX: Math.abs(vs.x - (a.right + b.left) / 2), vsY: Math.abs(vs.y - mid(a).y),
          overflow: panel.scrollWidth - panel.clientWidth,
          posterBottom: a.bottom, height: innerHeight,
        };
      });
      expect(m.worstLine).toBeLessThan(1);
      expect(m.vsX).toBeLessThan(1);
      expect(m.vsY).toBeLessThan(1);
      expect(m.overflow).toBe(0);
      expect(m.posterBottom).toBeLessThan(m.height); // a dupla inteira à vista, sem rolar
    });
  }

  test('"Voltar" desfaz um voto por vez, entre fases e depois do campeão', async ({ page }) => {
    const undo = page.locator('#battle-undo');
    await expect(undo).toBeHidden(); // nada para desfazer ainda
    const first = await pair(page);
    await page.locator('#battle-arena .battle__fighter').first().click();
    await expect(undo).toBeVisible();
    await undo.click();
    await expect(page.locator('#battle-stage')).toHaveText('Quartas de final · duelo 1 de 4');
    expect(await pair(page)).toEqual(first);
    await expect(undo).toBeHidden();
    await expect(page.locator('#battle-arena .battle__fighter').first()).toBeFocused();

    // Fecha as quartas e volta: a última dupla das quartas reaparece
    for (let i = 0; i < 4; i++) await page.locator('#battle-arena .battle__fighter').nth(1).click();
    await expect(page.locator('#battle-stage')).toHaveText('Semifinal · duelo 1 de 2');
    await undo.click();
    await expect(page.locator('#battle-stage')).toHaveText('Quartas de final · duelo 4 de 4');
    await page.locator('#battle-arena .battle__fighter').first().click(); // agora o da esquerda

    // Até o campeão, e voltar para a final para escolher o outro
    for (let i = 0; i < 3; i++) await page.locator('#battle-arena .battle__fighter').first().click();
    await expect(page.locator('#battle-stage')).toHaveText('Campeão');
    const winner = await page.locator('#battle-champion-name .sr-only').textContent();
    await expect(undo).toBeVisible();
    await undo.click();
    await expect(page.locator('#battle-stage')).toHaveText('Final');
    await expect(page.locator('#battle-result')).toBeHidden();
    await page.locator('#battle-arena .battle__fighter').nth(1).click();
    await expect(page.locator('#battle-champion-name .sr-only')).not.toHaveText(winner);
  });

  test('"Nova batalha" começa sem nada para desfazer', async ({ page }) => {
    for (let i = 0; i < 7; i++) await page.locator('#battle-arena .battle__fighter').first().click();
    await page.getByRole('button', { name: 'Nova batalha' }).click();
    await expect(page.locator('#battle-stage')).toHaveText('Quartas de final · duelo 1 de 4');
    await expect(page.locator('#battle-undo')).toBeHidden();
  });
});
