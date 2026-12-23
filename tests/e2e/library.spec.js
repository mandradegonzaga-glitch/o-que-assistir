// Repasse do redesign, etapa 3 (2026-11-11): abertura da Biblioteca em cartões com a pilha de
// pôsteres (Binge) que abre em leque (clleancode), "Editar" para remover, filtro por tipo, nota
// embaixo do pôster, "Sair" no perfil e o boneco no avatar do convidado
import { test, expect, enterAsGuest, modal, openLibrary, openLibraryTab, showTop10, openProfile } from './support/app.js';

const seed = (page, { watchlist = [], history = [], episodes = {} }) => page.addInitScript(([w, h, e]) => {
  if (sessionStorage.getItem('__seeded')) return;
  sessionStorage.setItem('__seeded', '1');
  localStorage.setItem('guest_watchlist', JSON.stringify(w));
  localStorage.setItem('guest_history', JSON.stringify(h));
  localStorage.setItem('guest_episodes', JSON.stringify(e));
}, [watchlist, history, episodes]);
// Série começada neste aparelho (1 de 3 episódios): aparece em Em Andamento
const started = (id, title) => ({ [id]: { id, title, poster: `/${id}.jpg`, type: 'tv', keys: [`${id}-s1-e1`], updatedAt: id } });

const item = (id, type, rating) => ({ id, title: `Título ${id}`, poster: `/${id}.jpg`, type, ...(rating && { rating }) });
const tile = (page, tab) => page.locator(`#library-overview [data-arg="${tab}"]`);

// Captação da Biblioteca (2026-12-08): resumo numa linha (Binge, Reelmark), sortear da própria lista
// (Watchlist Central) e quanto falta para os salvos estrearem (Binge), na identidade do app
test.describe('Biblioteca: ideias da captação', () => {
  test('resumo numa linha embaixo do título, que acompanha a biblioteca', async ({ page }) => {
    await seed(page, { watchlist: [item(1, 'movie'), item(2, 'tv')], history: [item(3, 'movie')] });
    await enterAsGuest(page);
    await page.locator('#tab-mode-library').click();
    await expect(page.locator('#library-summary')).toHaveText('2 para ver, 1 visto');

    // a linha acompanha a biblioteca: tirar um título muda o número
    await tile(page, 'watchlist').click();
    await page.locator('#library-content .library-item').first().hover();
    await page.getByRole('button', { name: 'Remover Título 1' }).click();
    await expect(page.locator('#library-summary')).toHaveText('1 para ver, 1 visto');
  });

  test('sem nada salvo, o resumo some', async ({ page }) => {
    await enterAsGuest(page);
    await page.locator('#tab-mode-library').click();
    await expect(page.locator('#library-overview .library-tile')).toHaveCount(4);
    await expect(page.locator('#library-summary')).toBeHidden();
  });

  test('"Sortear daqui": sorteia só da lista (e do tipo filtrado), e "Sortear outro" continua nela', async ({ page, tmdbUrls }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await seed(page, { watchlist: [item(1, 'movie'), item(2, 'tv'), item(3, 'tv')] });
    await enterAsGuest(page);
    await openLibrary(page);
    const draw = page.getByRole('button', { name: 'Sortear daqui' });

    await page.locator('.library-filter__pill[data-arg="tv"]').click();
    const before = tmdbUrls.filter(u => u.pathname.includes('/discover/')).length;
    await draw.click();
    await expect(modal(page)).toBeVisible();
    await expect(page.locator('#m-title')).toHaveText(/^(Filme Dois|Filme Três)$/);
    await expect(page.locator('#btn-sortear-outro')).toBeVisible();

    await page.locator('#btn-sortear-outro').click();
    await expect(page.locator('#m-title')).toHaveText(/^(Filme Dois|Filme Três)$/);
    // nada veio dos filtros do Início
    expect(tmdbUrls.filter(u => u.pathname.includes('/discover/')).length).toBe(before);
    // e quem sorteou fica no histórico de sorteios, como os outros
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('sorteio_history') || '[]').length)).toBe(2);
  });

  test('"Sortear daqui" só aparece em Quero Assistir com dois títulos ou mais', async ({ page }) => {
    await seed(page, { watchlist: [item(1, 'movie'), item(2, 'tv')], history: [item(3, 'movie'), item(4, 'movie')] });
    await enterAsGuest(page);
    await openLibrary(page);
    const draw = page.getByRole('button', { name: 'Sortear daqui' });
    await expect(draw).toBeVisible();
    await page.locator('.library-filter__pill[data-arg="tv"]').click();
    await expect(draw).toBeHidden();
    await page.locator('#tab-vistos').click();
    await expect(page.locator('#library-content .library-item')).toHaveCount(2);
    await expect(draw).toBeHidden();
  });

  test('filtros e "Sortear daqui" cabem no computador e no celular estreito', async ({ page }) => {
    await seed(page, { watchlist: [item(1, 'movie'), item(2, 'tv'), item(3, 'anime'), item(4, 'novela')] });
    for (const width of [1280, 390, 320]) {
      await page.setViewportSize({ width, height: 800 });
      await enterAsGuest(page);
      await openLibrary(page);
      const fits = await page.locator('.library-toolbar').evaluate(bar => {
        const box = bar.getBoundingClientRect();
        return [...bar.querySelectorAll('button')].every(b => {
          const r = b.getBoundingClientRect();
          return r.left >= box.left - 0.5 && r.right <= box.right + 0.5 && b.scrollWidth <= b.clientWidth + 1;
        }) && document.documentElement.scrollWidth <= innerWidth;
      });
      expect(fits, `${width}px`).toBe(true);
      await expect(page.getByRole('button', { name: 'Sortear daqui' })).toBeVisible();
    }
  });

  // O brilho do efeito 3D fica preso ao pôster, cortado nos cantos, como nas fileiras do Início (2026-12-09)
  test('o brilho do pôster não passa da borda nem cobre a nota', async ({ page }) => {
    await seed(page, { watchlist: [item(1, 'movie')], history: [] });
    await enterAsGuest(page);
    await openLibrary(page);
    const host = page.locator('#library-content .library-item__poster').first();
    const box = await host.evaluate(el => ({ overflow: getComputedStyle(el).overflow, card: getComputedStyle(el.closest('.library-item'), '::after').content, host: el.getBoundingClientRect().height, img: el.querySelector('img').getBoundingClientRect().height }));
    expect(box.overflow).toBe('hidden');
    expect(box.card).toBe('none');
    expect(Math.abs(box.host - box.img)).toBeLessThan(2);
  });

  test('salvos que ainda não estrearam mostram quanto falta', async ({ page }) => {
    // datas a partir de hoje (com o relógio do teste parado, a troca de tela não terminava)
    const pad = n => String(n).padStart(2, '0');
    const inDays = n => { const d = new Date(); d.setDate(d.getDate() + n); return d; };
    const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const far = inDays(60);
    const farLabel = `Em ${pad(far.getDate())}/${pad(far.getMonth() + 1)}${far.getFullYear() === new Date().getFullYear() ? '' : `/${far.getFullYear()}`}`;
    const soon = (id, release) => ({ ...item(id, 'movie'), release });
    await seed(page, { watchlist: [soon(1, iso(inDays(12))), soon(2, iso(inDays(1))), soon(3, iso(inDays(-200))), soon(4, iso(far)), item(5, 'movie')] });
    await enterAsGuest(page);
    await openLibrary(page);
    const badge = id => page.locator(`#library-content .library-item__open[data-id="${id}"] .poster-badge--premiere`);
    await expect(badge(1)).toHaveText('Em 12 dias');
    await expect(badge(2)).toHaveText('Amanhã');
    await expect(badge(3)).toHaveCount(0);
    await expect(badge(4)).toHaveText(farLabel);
    await expect(badge(5)).toHaveCount(0);
    await expect(page.locator('#library-content .library-item__open[data-id="1"]')).toHaveAttribute('aria-label', /estreia em 12 dias/);
    // o selo fica dentro do pôster, no canto de baixo (a nota vem embaixo dele)
    await expect(badge(1)).toBeVisible();
    const box = await badge(1).evaluate(tag => {
      const poster = tag.closest('.library-item__open').querySelector('img').getBoundingClientRect();
      const r = tag.getBoundingClientRect();
      return { inside: r.top >= poster.top && r.bottom <= poster.bottom && r.left >= poster.left, nearBottom: poster.bottom - r.bottom };
    });
    expect(box.inside).toBe(true);
    expect(box.nearBottom).toBeLessThan(12);
  });

  test('salvar pela página do título guarda a data de estreia', async ({ page }) => {
    await enterAsGuest(page);
    await page.locator('#direct-search').fill('Filme');
    await page.locator('#direct-search').press('Enter');
    await page.locator('.result-item').first().click();
    await page.locator('#btn-salvar').click();
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('guest_watchlist'))[0]?.release)).toBe('2020-01-01');
  });
});

test.describe('abertura da Biblioteca', () => {
  test('um cartão por parte, com a contagem; tocar abre a lista e "Visão geral" volta', async ({ page }) => {
    await seed(page, { watchlist: [item(1, 'movie'), item(2, 'tv')], history: [item(3, 'movie')] });
    await enterAsGuest(page);
    await page.locator('#tab-mode-library').click();

    await expect(page.locator('#library-overview .library-tile__name')).toHaveText(['Quero Assistir', 'Em Andamento', 'Já Assistidos', 'Minhas Listas']);
    await expect(page.locator('[data-count="watchlist"]')).toHaveText('2 títulos');
    await expect(page.locator('[data-count="vistos"]')).toHaveText('1 título');
    await expect(page.locator('[data-count="andando"]')).toHaveText('Nenhum ainda');
    await expect(tile(page, 'watchlist').locator('img.library-tile__poster')).toHaveCount(2);
    await expect(page.locator('#library-browser')).toBeHidden();

    await tile(page, 'vistos').click();
    await expect(page.locator('#library-browser')).toBeVisible();
    await expect(page.locator('#library-overview')).toBeHidden();
    await expect(page.locator('#tab-vistos')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#library-content .library-item')).toHaveCount(1);

    await page.getByRole('button', { name: 'Visão geral' }).click();
    await expect(page.locator('#library-overview')).toBeVisible();
  });

  test('a pilha abre em leque antes de entrar; com "reduzir movimento", entra direto', async ({ page }) => {
    await seed(page, { watchlist: [item(1, 'movie'), item(2, 'movie'), item(4, 'movie')] });
    await enterAsGuest(page);
    await page.locator('#tab-mode-library').click();
    const watchlist = tile(page, 'watchlist');
    const before = await watchlist.locator('.library-tile__poster').nth(1).evaluate(el => getComputedStyle(el).transform);
    await watchlist.click();
    // no meio do leque o pôster de baixo já saiu do lugar e a lista ainda não apareceu
    await expect.poll(() => watchlist.locator('.library-tile__poster').nth(1).evaluate(el => getComputedStyle(el).transform)).not.toBe(before);
    await expect(page.locator('#library-browser')).toBeVisible();

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.getByRole('button', { name: 'Visão geral' }).click();
    await tile(page, 'watchlist').click();
    await expect(page.locator('#library-browser')).toBeVisible();
  });

  // Achado ao investigar um teste instável (2026-11-12): durante o leque a visão geral continua na
  // tela, e um segundo toque em outro cartão abria a outra parte por cima da primeira
  test('dois toques seguidos: vale o primeiro cartão, o segundo é ignorado durante o leque', async ({ page }) => {
    await seed(page, { watchlist: [item(1, 'movie')], history: [item(3, 'movie')] });
    await enterAsGuest(page);
    await page.locator('#tab-mode-library').click();
    await expect(page.locator('[data-count="vistos"]')).toHaveText('1 título');
    // o segundo toque vem um instante depois, com o primeiro cartão ainda abrindo em leque
    await page.evaluate(() => new Promise(resolve => {
      document.querySelector('#library-overview [data-arg="vistos"]').click();
      setTimeout(() => { document.querySelector('#library-overview [data-arg="watchlist"]').click(); resolve(); }, 100);
    }));
    await expect(page.locator('#library-browser')).toBeVisible();
    await expect(page.locator('#tab-vistos')).toHaveAttribute('aria-selected', 'true');
    // nenhuma abertura atrasada troca a parte depois
    await page.waitForTimeout(800);
    await expect(page.locator('#tab-vistos')).toHaveAttribute('aria-selected', 'true');
  });
});

test.describe('Biblioteca no celular (toque)', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('o x fica à vista em Quero Assistir, Já Assistidos e Em Andamento, como em Minhas Listas', async ({ page }) => {
    await seed(page, { watchlist: [item(1, 'movie')], history: [item(3, 'movie')], episodes: started(7, 'Série Sete') });
    await enterAsGuest(page);
    await page.locator('#nav-library').click(); // no celular, pela barra de baixo
    await tile(page, 'watchlist').click();
    await expect(page.getByRole('button', { name: 'Remover Título 1' })).toHaveCSS('opacity', '1');
    await page.locator('#tab-vistos').click();
    await expect(page.getByRole('button', { name: 'Remover Título 3' })).toHaveCSS('opacity', '1');
    await page.locator('#tab-andando').click();
    await expect(page.getByRole('button', { name: 'Tirar Série Sete de Em Andamento' })).toHaveCSS('opacity', '1');
  });
});

test.describe('lista da Biblioteca', () => {
  // 2026-12-08: o usuário pediu o x de Minhas Listas também em Quero Assistir, Já Assistidos e Em
  // Andamento, no lugar do modo "Editar": no computador aparece ao passar o mouse; no toque, sempre
  test('computador: o x aparece ao passar o mouse, tira com "Desfazer" e não há mais "Editar"', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await seed(page, { watchlist: [item(1, 'movie'), item(2, 'movie')], history: [item(3, 'movie')] });
    await enterAsGuest(page);
    await openLibrary(page);
    await expect(page.locator('#library-content .library-item')).toHaveCount(2);
    await expect(page.getByRole('button', { name: /^(Editar|Concluir)$/ })).toHaveCount(0);

    const remove = page.getByRole('button', { name: 'Remover Título 1' });
    await expect(remove).toHaveCSS('opacity', '0');
    await page.locator('#library-content .library-item').first().hover();
    await expect(remove).toHaveCSS('opacity', '1');
    await remove.click();
    await expect(page.locator('#library-content .library-item:visible')).toHaveCount(1);
    await page.locator('#undo-toast-btn').click();
    await expect(page.locator('#library-content .library-item:visible')).toHaveCount(2);

    // Já Assistidos também
    await page.locator('#tab-vistos').click();
    await page.locator('#library-content .library-item').first().hover();
    await expect(page.getByRole('button', { name: 'Remover Título 3' })).toHaveCSS('opacity', '1');
  });

  test('Em Andamento: o x tira a série (os episódios marcados saem), com "Desfazer"', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await seed(page, { episodes: { ...started(7, 'Série Sete'), ...started(8, 'Série Oito') } });
    await enterAsGuest(page);
    await openLibraryTab(page, 'andando');
    const cards = page.locator('#library-content .up-next-card');
    await expect(cards).toHaveCount(2);
    const remove = page.getByRole('button', { name: 'Tirar Série Sete de Em Andamento' });
    await expect(remove).toHaveCSS('opacity', '0');
    await cards.filter({ hasText: 'Série Sete' }).hover();
    await expect(remove).toHaveCSS('opacity', '1');

    // desfazer: volta e os episódios continuam
    await remove.click();
    await expect(page.locator('#library-content .up-next-card:visible')).toHaveCount(1);
    await page.locator('#undo-toast-btn').click();
    await expect(page.locator('#library-content .up-next-card:visible')).toHaveCount(2);

    // sem desfazer: depois do aviso, a série sai de vez
    await cards.filter({ hasText: 'Série Sete' }).hover();
    await remove.click();
    await expect.poll(() => page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('guest_episodes')))), { timeout: 10_000 }).toEqual(['8']);
    await expect(page.locator('#library-content .up-next-card')).toHaveCount(1);
    await expect(page.locator('#library-content .up-next-card')).toHaveText(/Série Oito/);
  });

  test('o x não cobre o nome nem o botão Episódios do cartão de Em Andamento', async ({ page }) => {
    await seed(page, { episodes: started(7, 'Série com um nome bem comprido para ocupar a linha toda') });
    for (const width of [1280, 390, 320]) {
      await page.setViewportSize({ width, height: 800 });
      await enterAsGuest(page);
      await openLibraryTab(page, 'andando');
      const card = page.locator('#library-content .up-next-card');
      await expect(card).toHaveCount(1);
      const clear = await card.evaluate(c => {
        const x = c.querySelector('.remove-btn').getBoundingClientRect();
        const overlaps = el => { const r = el.getBoundingClientRect(); return x.left < r.right && x.right > r.left && x.top < r.bottom && x.bottom > r.top; };
        const box = c.getBoundingClientRect();
        return !overlaps(c.querySelector('.up-next-card__title')) && !overlaps(c.querySelector('.up-next-card__action'))
          && x.right <= box.right + 0.5 && document.documentElement.scrollWidth <= innerWidth;
      });
      expect(clear, `${width}px`).toBe(true);
    }
  });

  test('filtro por tipo, grupos em frase normal e a nota embaixo do pôster', async ({ page }) => {
    await seed(page, { watchlist: [item(1, 'movie', 8.4), item(2, 'tv'), item(3, 'movie')] });
    await enterAsGuest(page);
    await openLibrary(page);

    await expect(page.locator('.library-group-title')).toHaveText(['Filmes · 2', 'Séries · 1']);
    const pills = page.locator('.library-filter__pill');
    await expect(pills).toHaveText(['Todos 3', 'Filmes 2', 'Séries 1']);
    await pills.filter({ hasText: 'Séries' }).click();
    await expect(page.locator('#library-content .library-item')).toHaveCount(1);
    await expect(page.locator('.library-group-title')).toHaveText('Séries · 1');

    await pills.filter({ hasText: 'Todos' }).click();
    const rated = page.locator('#library-content .library-item__open[data-id="1"]');
    await expect(rated.locator('.library-item__rating')).toHaveText('★ 8,4');
    await expect(rated).toHaveAttribute('aria-label', 'Título 1, nota 8,4');
    // O nome embaixo do pôster, e a nota depois dele (pedido de 2026-12-09)
    await expect(rated.locator('.library-item__name')).toHaveText('Título 1');
    const [name, rating] = [await rated.locator('.library-item__name').boundingBox(), await rated.locator('.library-item__rating').boundingBox()];
    expect(rating.y).toBeGreaterThanOrEqual(name.y + name.height - 1);
    // Salvo antes de a nota ser guardada junto: ela vem do TMDB ao entrar e fica gravada no aparelho
    const old = page.locator('#library-content .library-item__open[data-id="3"]');
    await expect(old.locator('.library-item__rating')).toHaveText('★ 8,5');
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('guest_watchlist')).find(i => i.id === 3).rating)).toBe(8.5);
  });

  test('listas e coleções: nome e nota embaixo do pôster', async ({ page }) => {
    await page.addInitScript(() => {
      if (sessionStorage.getItem('__seededLists')) return;
      sessionStorage.setItem('__seededLists', '1');
      localStorage.setItem('guest_lists', JSON.stringify([{ id: 'g1', name: 'terror', emoji: '🎃', items: [{ id: 3, title: 'Filme Três', poster: '/3.jpg', type: 'movie' }] }]));
    });
    await enterAsGuest(page);
    await openLibraryTab(page, 'listas');
    await page.locator('#library-content .list-card:not(.list-card--collection)').click();
    const card = page.locator('#library-content .library-item__open').first();
    await expect(card.locator('.library-item__name')).toHaveText('Filme Três');
    await expect(card.locator('.library-item__rating')).toHaveText('★ 8,5'); // completada pelo TMDB
    await expect(card).toHaveAttribute('aria-label', 'Filme Três, nota 8,5');

    await page.getByRole('button', { name: 'Todas as listas' }).click();
    await page.locator('#library-content .list-card--collection', { hasText: 'Clássicos do terror' }).click();
    const first = page.locator('#library-content .library-item__open').first();
    await expect(first.locator('.library-item__name')).not.toBeEmpty();
    await expect(first.locator('.library-item__rating')).toHaveText('★ 8,5');
  });

  test('salvar pelo título guarda a nota do TMDB', async ({ page }) => {
    await enterAsGuest(page);
    await showTop10(page);
    await page.locator('#trending-row .result-item').first().click();
    await expect(modal(page)).toBeVisible();
    await page.locator('#btn-salvar').click();
    await openLibrary(page);
    await expect(page.locator('#library-content .library-item__rating').first()).toHaveText('★ 8,5');
  });
});

test.describe('topo', () => {
  // Desde 2026-12-02 o convidado não "sai": entra numa conta pelo "Entrar" do topo
  test('convidado: avatar com o boneco (não um "?"); "Entrar" no topo e nenhum "Sair"', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await enterAsGuest(page);
    await expect(page.locator('#user-avatar svg')).toBeVisible();
    await expect(page.locator('#user-avatar')).not.toHaveText('?');
    await expect(page.locator('.header-actions #logout-btn')).toHaveCount(0);

    await openProfile(page, 'Ajustes');
    await expect(page.locator('#modal-profile')).toBeVisible();
    await expect(page.locator('#profile-avatar-large svg')).toBeVisible(); // o mesmo boneco do topo
    await expect(page.locator('#modal-profile #logout-btn')).toBeHidden();
    await expect(page.locator('#account-section')).toBeHidden(); // sem conta não há nome nem senha para guardar
    await expect(page.locator('#change-password-section')).toBeHidden();
  });

  // 2026-12-05: sem sessão, o SDK 2.39.3 perguntava ao servidor quem é o usuário e voltava 403
  // ("missing sub claim") em toda abertura como convidado
  test('convidado: abrir o app não dá erro de usuário no console', async ({ page }) => {
    const authErrors = [];
    page.on('console', msg => { if (msg.type() === 'error' && /usuário/.test(msg.text())) authErrors.push(msg.text()); });
    await enterAsGuest(page);
    expect(authErrors).toEqual([]);
  });

  // 2026-12-05: enquanto a sessão não respondia, o topo mostrava o "?" e Amigos do HTML inicial
  test('enquanto a sessão não responde, o topo não mostra "?" nem Amigos', async ({ page }) => {
    await page.addInitScript(() => { window.__TEST.holdAuth = true; });
    await page.goto('/');
    await expect(page.locator('.user-pill')).toBeVisible();
    await expect(page.locator('#user-avatar')).not.toHaveText('?');
    await expect(page.locator('#btn-friends')).toBeHidden();
    await page.evaluate(() => window.__releaseAuth());
    await expect(page.locator('#btn-login')).toBeVisible();
    await expect(page.locator('#btn-friends')).toBeHidden();
  });

  // 2026-12-05: no computador, "Entrar" e "Convidado" lado a lado diziam a mesma coisa
  test('computador, convidado: só o boneco, sem o nome "Convidado"', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await enterAsGuest(page);
    await expect(page.locator('#user-avatar svg')).toBeVisible();
    await expect(page.locator('#user-display')).toBeHidden();
  });
});

test.describe('topo com conta', () => {
  test.use({ logged: true });

  test('computador: o nome da pessoa aparece ao lado do avatar', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await expect(page.locator('#user-display')).toBeVisible();
    await expect(page.locator('#user-display')).toHaveText('Pessoa Teste');
  });
});
