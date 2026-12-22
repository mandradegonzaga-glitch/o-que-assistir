import { test, expect, enterAsGuest, modal, openApp, guestReady, showTop10, openProfile } from './support/app.js';

// Histórico do convidado já gravado no aparelho, antes de o app abrir
const seedHistory = (page, history) => page.addInitScript(list => {
  if (!sessionStorage.getItem('__seeded')) {
    sessionStorage.setItem('__seeded', '1');
    localStorage.setItem('guest_history', JSON.stringify(list));
  }
}, history);

const at = (y, m, d) => new Date(y, m, d, 12).toISOString();

// Com nota, como tudo que se guarda desde title_rating.sql: sem ela, a Biblioteca a pede ao TMDB ao entrar
const HISTORY = [
  { id: 11, rating: 7.5, title: 'A', poster: '/a.jpg', type: 'movie', year: '1984', genres: [27], watchedAt: at(2026, 10, 2) },
  { id: 12, rating: 7.5, title: 'B', poster: '/b.jpg', type: 'movie', year: '1987', genres: [27], watchedAt: at(2026, 10, 3) },
  { id: 13, rating: 7.5, title: 'C', poster: '/c.jpg', type: 'tv', year: '2015', genres: [35, 10759], watchedAt: at(2026, 9, 10) },
  { id: 14, rating: 7.5, title: 'D', poster: '/d.jpg', type: 'dorama', year: '2021', genres: [18, 10749], watchedAt: at(2026, 7, 1) },
  { id: 15, rating: 7.5, title: 'E', poster: '/e.jpg', type: 'movie', year: '1989', genres: [{ id: 27, name: 'Terror' }], watchedAt: at(2026, 10, 4) },
];

test.describe('DNA do usuário', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(new Date(2026, 10, 5, 12));
  });

  test('sem títulos vistos, convida a marcar', async ({ page }) => {
    await enterAsGuest(page);
    await openProfile(page);
    await expect(page.locator('#dna-summary')).toHaveText('Marque títulos como assistidos para descobrir o seu gosto.');
    await expect(page.locator('#dna-genres li')).toHaveCount(0);
    await expect(page.locator('#dna-months-wrap')).toBeHidden();
  });

  test('mostra gêneros, tipos, década e meses do histórico', async ({ page }) => {
    await seedHistory(page, HISTORY);
    await enterAsGuest(page);
    await openProfile(page);

    // Terror 3, Comédia/Ação/Aventura 1/3 cada, Drama/Romance 1/2 cada → 60, 10, 10, 7, 7, Outros 6
    await expect(page.locator('#dna-summary')).toBeHidden(); // os gêneros já dizem
    await expect(page.locator('#dna-note')).toBeHidden();
    const rows = page.locator('#dna-genres li');
    await expect(rows).toHaveCount(6);
    await expect(rows.first()).toContainText('Terror');
    await expect(rows.first()).toContainText('60%');
    // Outros (Comédia 1/3, 6%): sem barra, com o nome do que entrou nele
    await expect(rows.last()).toHaveText('Outros6%Comédia');
    await expect(rows.last().locator('.dna__genre-track')).toHaveCount(0);
    await expect(rows.first().locator('.dna__genre-fill')).toHaveAttribute('style', /width: 100%/); // o mais forte enche a barra

    const facts = page.locator('#dna-facts');
    await expect(facts).toContainText('Filmes3');
    await expect(facts).toContainText('Séries1');
    await expect(facts).toContainText('Doramas1');
    await expect(facts).not.toContainText('Animes'); // zero não aparece
    await expect(facts).not.toContainText('Década'); // já está no ingresso

    const months = page.locator('#dna-months li');
    await expect(months).toHaveCount(6);
    await expect(months.last()).toHaveAttribute('aria-label', 'nov: 3 títulos');
    await expect(months.nth(4)).toHaveAttribute('aria-label', 'out: 1 título');
    await expect(months.nth(3)).toHaveAttribute('aria-label', 'set: nenhum título');
    await expect(months.nth(3).locator('.dna__month-fill')).toHaveClass(/is-empty/);
    await expect(page.locator('#profile-summary')).toHaveText('5 vistos, nível Calouro');
  });

  test('marcar como visto atualiza o DNA ao abrir o perfil de novo', async ({ page }) => {
    await enterAsGuest(page);
    await showTop10(page);
    await page.locator('#trending-row .result-item').first().click();
    await expect(modal(page)).toBeVisible();
    await page.locator('#btn-visto').click();
    await page.keyboard.press('Escape');
    await openProfile(page);
    await expect(page.locator('#dna-genres li')).toHaveText('Drama100%');
    await expect(page.locator('#dna-note')).toHaveText('Seu gosto ainda está se formando: ele usa 1 título até agora.');
    await expect(page.locator('#dna-months li').last()).toHaveAttribute('aria-label', 'nov: 1 título');
  });

  test('cabe na tela do celular sem rolagem lateral', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await seedHistory(page, HISTORY);
    await enterAsGuest(page);
    await openProfile(page);
    await expect(page.locator('#dna-genres li')).toHaveCount(6);
    const overflow = await page.locator('#profile-panel-taste').evaluate(el => el.scrollWidth - el.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    const facts = await page.locator('.dna__fact').evaluateAll(els => els.map(e => e.getBoundingClientRect().width));
    facts.forEach(w => expect(w).toBeGreaterThan(80));
    await expect(page.locator('#dna-life')).toContainText('Atriz Teste');
    expect(await page.locator('#profile-panel-taste').evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  });
});

test.describe('horas assistidas e ator mais visto', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(new Date(2026, 10, 5, 12));
  });

  const detailCalls = urls => urls.filter(u => /\/(movie|tv)\/\d+$/.test(u.pathname.replace(/^.*\/tmdb/, '')));

  test('soma filmes e séries inteiras, acha o ator e guarda para a próxima vez', async ({ page, tmdbUrls }) => {
    await seedHistory(page, HISTORY);
    await enterAsGuest(page);
    await openProfile(page);

    // 3 filmes × 120 min + série e dorama inteiros (3 episódios × 45 min cada) = 630 min ≈ 11 h
    const life = page.locator('#dna-life');
    await expect(life).toContainText('Horas assistidas11 haprox., pelo TMDB');
    await expect(life).toContainText('Ator mais vistoAtriz Testeem 5 títulos');
    await expect(life).not.toHaveAttribute('aria-busy');

    const calls = detailCalls(tmdbUrls);
    expect(calls).toHaveLength(5);
    calls.forEach(u => expect(u.searchParams.get('append_to_response')).toBe('credits'));
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('title_facts')));
    expect(Object.keys(saved).sort()).toEqual(['movie:11', 'movie:12', 'movie:15', 'tv:13', 'tv:14']);
    expect(saved['tv:13']).toMatchObject({ episodeRuntime: 45, episodes: 3 });

    // Reabrir (e recarregar) não busca de novo
    await page.keyboard.press('Escape');
    await page.reload();
    await guestReady(page);
    await openProfile(page);
    await expect(life).toContainText('11 h');
    expect(detailCalls(tmdbUrls)).toHaveLength(5);
  });

  test('sem TMDB, avisa e não inventa número', async ({ page }) => {
    await page.route('**/functions/v1/tmdb/movie/**', route => route.abort());
    await page.route('**/functions/v1/tmdb/tv/**', route => route.abort());
    await seedHistory(page, HISTORY);
    await enterAsGuest(page);
    await openProfile(page);
    const life = page.locator('#dna-life');
    await expect(life).toContainText('Horas assistidas—Sem conexão com o TMDB');
    await expect(life).toContainText('Ator mais visto—Sem conexão com o TMDB');
    // O resto do DNA continua
    await expect(page.locator('#dna-genres li').first()).toHaveText('Terror60%');
  });

  test('com um título só, ninguém repetiu ainda', async ({ page }) => {
    await seedHistory(page, HISTORY.slice(0, 1));
    await enterAsGuest(page);
    await openProfile(page);
    await expect(page.locator('#dna-life')).toContainText('Horas assistidas2 h');
    await expect(page.locator('#dna-life')).toContainText('Ator mais visto—Ninguém apareceu em 2 títulos ainda');
  });

  test.describe('com conta', () => {
    test.use({ logged: true });

    test('conta episódios de série em andamento e apaga os detalhes ao sair', async ({ page }) => {
      await page.addInitScript(() => {
        if (sessionStorage.getItem('__db')) return;
        const db = {
          profiles: [{ id: 'u1', username: 'teste', display_name: 'Pessoa Teste', email: 't@t.dev', roulette_wins: 0 }],
          watch_history: [{ user_id: 'u1', tmdb_id: 11, title: 'A', poster_path: '/a.jpg', media_type: 'movie', release_year: '1984', genres: [27], watched_at: new Date(2026, 10, 2).toISOString() }],
          watchlist: [], user_preferences: [], user_badges: [], sorteio_history: [], blacklist: [],
          episode_progress: [1, 2].map(n => ({ user_id: 'u1', series_id: 20, series_title: 'S', series_poster: '/s.jpg', media_type: 'tv', season_number: 1, episode_number: n })),
        };
        sessionStorage.setItem('__db', JSON.stringify(db));
      });
      await openApp(page);
      await openProfile(page);
      // 120 min do filme + 2 episódios × 45 min = 210 min ≈ 4 h
      await expect(page.locator('#dna-life')).toContainText('Horas assistidas4 h');
      expect(await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('title_facts'))).sort())).toEqual(['movie:11', 'tv:20']);

      await page.getByRole('tab', { name: 'Ajustes' }).click();
      await page.locator('#logout-btn').click(); // o "Sair" fica no perfil
      await page.locator('#confirm-ok').click();
      await guestReady(page); // sair volta ao convidado
      expect(await page.evaluate(() => localStorage.getItem('title_facts'))).toBeNull();
    });
  });
});

// Repasse da etapa 5d (2026-11-11): cartão-ingresso "Seu gosto" no alto do DNA
test.describe('cartão "Seu gosto"', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(new Date(2026, 10, 5, 12));
  });

  test('três dados, os gêneros acesos e o que combina, sem o que já foi visto', async ({ page, tmdbUrls }) => {
    await seedHistory(page, HISTORY);
    await enterAsGuest(page);
    await openProfile(page);
    const card = page.locator('#taste-ticket');
    await expect(card).toBeVisible();
    await expect(card.locator('.taste-ticket__title')).toHaveText('Seu gosto');
    await expect(card.locator('.taste-ticket__stat dd')).toHaveText(['Terror', 'Anos 80', '5']);
    await expect(card.locator('.taste-pill.is-lit', { hasText: 'Terror' })).toHaveCount(1);
    await expect(card.locator('.taste-pill.is-lit', { hasText: 'Suspense' })).toHaveCount(0);

    // combina: filmes conhecidos de terror (a lista falsa do TMDB não tem nenhum dos vistos)
    const matches = card.locator('.taste-ticket__match');
    await expect(matches).toHaveCount(3);
    const asked = tmdbUrls.filter(u => u.pathname.endsWith('/discover/movie') && u.searchParams.get('with_genres') === '27');
    expect(asked.length).toBeGreaterThan(0);
    await matches.first().click();
    await expect(modal(page)).toBeVisible();
    await expect(page.locator('#m-title')).toHaveText('Filme Um');
  });

  test('sem nada visto, o cartão não aparece (fica o convite do DNA)', async ({ page }) => {
    await enterAsGuest(page);
    await openProfile(page);
    await expect(page.locator('#dna-summary')).toHaveText('Marque títulos como assistidos para descobrir o seu gosto.');
    // o elemento existe e está escondido (toBeHidden sozinho passaria sem o elemento)
    await expect(page.locator('#taste-ticket')).toHaveAttribute('hidden', '');
  });

  test.describe('com conta', () => {
    test.use({ logged: true });

    test('o cartão leva o nome da conta', async ({ page }) => {
      await page.addInitScript(() => {
        if (sessionStorage.getItem('__db')) return;
        sessionStorage.setItem('__db', JSON.stringify({
          profiles: [{ id: 'u1', username: 'teste', display_name: 'Pessoa Teste', email: 't@t.dev', roulette_wins: 0 }],
          watch_history: [{ user_id: 'u1', tmdb_id: 11, title: 'A', poster_path: '/a.jpg', media_type: 'movie', release_year: '1984', genres: [27], watched_at: new Date(2026, 10, 2).toISOString() }],
          watchlist: [], user_preferences: [], user_badges: [], sorteio_history: [], blacklist: [], episode_progress: [],
        }));
      });
      await openApp(page);
      await openProfile(page);
      await expect(page.locator('#taste-ticket .taste-ticket__title')).toHaveText('O gosto de Pessoa Teste');
    });
  });

  test('compartilhar: no computador, baixa a imagem do cartão', async ({ page }) => {
    await seedHistory(page, HISTORY);
    await enterAsGuest(page);
    await openProfile(page);
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Compartilhar meu gosto' }).click();
    expect((await download).suggestedFilename()).toBe('meu-gosto.png');
  });

  test('os três dados entram um a um (clleancode), e de uma vez com reduzir movimento', async ({ page }) => {
    await seedHistory(page, HISTORY);
    await enterAsGuest(page);
    await openProfile(page);
    const delays = () => page.locator('#taste-ticket .taste-ticket__stat').evaluateAll(els => els.map(el => getComputedStyle(el).animationDelay));
    expect(await delays()).toEqual(['0s', '0.16s', '0.32s']);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(await page.locator('#taste-ticket .taste-ticket__stat').first().evaluate(el => getComputedStyle(el).animationName)).toBe('none');
  });
});
