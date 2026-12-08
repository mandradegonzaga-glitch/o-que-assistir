// Etapa 3 do redesign: barra de baixo no celular, Biblioteca em tela própria e "Continue assistindo" no Início
import { test, expect, enterAsGuest, modal, guestReady } from './support/app.js';

const phone = { width: 390, height: 844 };

// Convidado com uma série começada neste aparelho (1 de 3 episódios)
const seedSeries = page => page.addInitScript(() => {
  if (sessionStorage.getItem('__seeded')) return;
  sessionStorage.setItem('__seeded', '1');
  localStorage.setItem('guest_episodes', JSON.stringify({
    1: { id: 1, title: 'Série Um', poster: '/s1.jpg', type: 'tv', keys: ['1-s1-e1'], updatedAt: 1 },
  }));
});

test.describe('barra de baixo (celular)', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(phone);
  });

  test('troca de tela, marca a atual e o nome fica junto do ícone', async ({ page }) => {
    await enterAsGuest(page);
    const nav = page.getByRole('navigation', { name: 'Navegação principal' });
    await expect(nav).toBeVisible();
    await expect(page.locator('.mode-tabs')).toBeHidden();
    await expect(page.locator('#nav-discover')).toHaveAttribute('aria-current', 'page');

    await page.locator('#nav-library').click();
    await expect(page.locator('#view-library')).toBeVisible();
    await expect(page.locator('#view-discover')).toBeHidden();
    await expect(page.locator('#nav-library')).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('#nav-discover')).not.toHaveAttribute('aria-current', 'page');
    await expect(page).toHaveURL(/modo=library/);

    await page.locator('#nav-roulette').click();
    await expect(page.locator('#view-roulette')).toBeVisible();
    await page.locator('#nav-discover').click();
    await expect(page.locator('#view-discover')).toBeVisible();
    await expect(page).not.toHaveURL(/modo=/);
  });

  // Barra do O que jogar (2026-12-02): um traço na cor do tipo, centrado embaixo da aba atual,
  // que acompanha a troca de tela
  test('o traço da aba atual fica centrado embaixo dela e vai junto ao trocar de tela', async ({ page }) => {
    await enterAsGuest(page);
    const offset = async (id) => page.evaluate((id) => {
      const tab = document.getElementById(id).getBoundingClientRect();
      const line = document.querySelector('.bottom-nav .nav-underline').getBoundingClientRect();
      return Math.abs((line.left + line.width / 2) - (tab.left + tab.width / 2));
    }, id);
    await expect.poll(() => offset('nav-discover')).toBeLessThanOrEqual(1);
    await page.locator('#nav-match').click();
    await expect.poll(() => offset('nav-match')).toBeLessThanOrEqual(1);
    await page.locator('#nav-library').click();
    await expect.poll(() => offset('nav-library')).toBeLessThanOrEqual(1);
  });

  test('o Sortear do meio fica no centro em qualquer tela e sorteia de onde estiver', async ({ page }) => {
    await enterAsGuest(page);
    const center = async () => {
      const box = await page.locator('#nav-sortear').boundingBox();
      return Math.round(box.x + box.width / 2);
    };
    const atHome = await center();
    expect(Math.abs(atHome - phone.width / 2)).toBeLessThanOrEqual(2);
    await page.locator('#nav-library').click();
    expect(await center()).toBe(atHome);

    await page.locator('#nav-sortear').click();
    await expect(modal(page)).toBeVisible();
    await expect(page.locator('#m-title')).not.toBeEmpty();
  });

  test('o fim da página não fica escondido atrás da barra', async ({ page }) => {
    await enterAsGuest(page);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const footer = await page.locator('.site-footer').boundingBox();
    const bar = await page.locator('.bottom-nav').boundingBox();
    expect(footer.y + footer.height).toBeLessThanOrEqual(bar.y);
  });
});

// 2026-12-05: no computador as abas do topo seguem a barra do celular: aba atual sem bloco na cor
// do tipo, com o mesmo traço que desliza até a aba nova
test.describe('abas do topo (computador)', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
  });

  test('a aba atual não vira um bloco na cor do tipo', async ({ page }) => {
    await enterAsGuest(page);
    const colors = await page.evaluate(() => {
      const tab = getComputedStyle(document.getElementById('tab-mode-discover'));
      const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent-primary').trim();
      const probe = document.createElement('i');
      probe.style.color = accent;
      document.body.append(probe);
      const accentRgb = getComputedStyle(probe).color;
      probe.remove();
      return { background: tab.backgroundColor, accentRgb };
    });
    expect(colors.background).not.toBe(colors.accentRgb);
  });

  test('o traço fica centrado embaixo da aba atual e vai junto ao trocar de tela', async ({ page }) => {
    await enterAsGuest(page);
    const offset = async (id) => page.evaluate((id) => {
      const tab = document.getElementById(id).getBoundingClientRect();
      const line = document.querySelector('.mode-tabs .nav-underline').getBoundingClientRect();
      return { center: Math.abs((line.left + line.width / 2) - (tab.left + tab.width / 2)), below: line.top >= tab.top + tab.height / 2 && line.bottom <= tab.bottom + 1 };
    }, id);
    await expect.poll(() => offset('tab-mode-discover')).toEqual(expect.objectContaining({ below: true }));
    await expect.poll(async () => (await offset('tab-mode-discover')).center).toBeLessThanOrEqual(1);
    await page.locator('#tab-mode-match').click();
    await expect.poll(async () => (await offset('tab-mode-match')).center).toBeLessThanOrEqual(1);
    await page.locator('#tab-mode-library').click();
    await expect.poll(async () => (await offset('tab-mode-library')).center).toBeLessThanOrEqual(1);
  });

  // 2026-12-05: a pílula solta no meio ficava pequena perto do resto, que ocupa a largura toda
  test('as abas ficam no cabeçalho, na linha do logo e do "Entrar"', async ({ page }) => {
    await enterAsGuest(page);
    const rows = await page.evaluate(() => {
      const mid = el => { const r = el.getBoundingClientRect(); return r.top + r.height / 2; };
      return {
        inHeader: Boolean(document.querySelector('header .mode-tabs')),
        logo: mid(document.querySelector('.logo')),
        tabs: mid(document.getElementById('tab-mode-discover')),
        login: mid(document.getElementById('btn-login')),
      };
    });
    expect(rows.inHeader).toBe(true);
    expect(Math.abs(rows.tabs - rows.logo)).toBeLessThanOrEqual(4);
    expect(Math.abs(rows.tabs - rows.login)).toBeLessThanOrEqual(4);
  });
});

// Entre o celular e o computador largo (tablet, janela estreita) as abas não podem encostar no
// logo nem nos botões, nem empurrar nada para fora. A página tem overflow-x: clip: o que passa da
// tela some sem barra de rolagem (com 700px o "?" sumia), então mede cada botão contra a tela.
for (const width of [700, 800, 900, 1024]) {
  test(`cabeçalho com ${width}px: abas inteiras, sem encostar em nada`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await enterAsGuest(page);
    const box = await page.evaluate(() => {
      const r = el => el.getBoundingClientRect();
      const tabs = [...document.querySelectorAll('.mode-tab')].map(r);
      const logo = r(document.querySelector('.logo h1'));
      const actions = r(document.querySelector('.header-actions'));
      const overlaps = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      const controls = [...document.querySelectorAll('header button')].filter(b => b.offsetParent).map(r);
      const lineHeight = parseFloat(getComputedStyle(document.querySelector('.logo h1')).lineHeight);
      return {
        outside: controls.filter(c => c.left < 0 || c.right > innerWidth).length,
        hits: tabs.filter(t => overlaps(t, logo) || overlaps(t, actions)).length,
        clipped: [...document.querySelectorAll('.mode-tab')].filter(t => t.scrollWidth > t.clientWidth + 1).length,
        logoLines: Math.round(logo.height / lineHeight),
      };
    });
    expect(box).toEqual({ outside: 0, hits: 0, clipped: 0, logoLines: 1 });
  });
}

// 2026-12-08: o usuário pediu que tocar no logo volte ao Início, como num site
test.describe('logo do topo', () => {
  for (const [label, viewport] of [['computador', { width: 1280, height: 800 }], ['celular', phone]]) {
    test(`${label}: tocar no logo volta ao Início, do alto da página`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await enterAsGuest(page);
      await page.locator(viewport === phone ? '#nav-library' : '#tab-mode-library').click();
      await expect(page.locator('#view-library')).toBeVisible();

      const logo = page.getByRole('button', { name: 'O Que Assistir? Ir para o Início' });
      await logo.click();
      await expect(page.locator('#view-discover')).toBeVisible();
      await expect(page.locator('#view-library')).toBeHidden();

      // já no Início, rolado para baixo: o logo leva de volta ao alto
      await page.evaluate(() => window.scrollTo({ top: 600, behavior: 'instant' }));
      await logo.click();
      await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
    });
  }

  test('o logo continua com a cara de título (sem visual de botão)', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await enterAsGuest(page);
    const logo = page.getByRole('button', { name: 'O Que Assistir? Ir para o Início' });
    await expect(logo).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(logo).toHaveCSS('cursor', 'pointer');
    await expect(page.locator('header h1')).toContainText('O Que Assistir?');
  });
});

test.describe('Biblioteca em tela própria', () => {
  test('no computador, é uma aba do topo e o link volta para ela', async ({ page }) => {
    await enterAsGuest(page);
    await expect(page.locator('.bottom-nav')).toBeHidden();
    await expect(page.locator('#view-library')).toBeHidden(); // não fica mais no fim do Início
    await page.locator('#tab-mode-library').click();
    await expect(page.locator('#view-library')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Biblioteca', level: 2 })).toBeVisible();

    await page.reload();
    await guestReady(page);
    await expect(page.locator('#view-library')).toBeVisible();
    await expect(page.locator('#tab-mode-library')).toHaveAttribute('aria-selected', 'true');
  });

  // Repasse da etapa 1 (2026-11-11): no celular a 2ª aba aparecia cortada ("Em Andament…") e as
  // outras ficavam fora da tela, sem nada dizendo que a fileira rolava. Todas inteiras e à vista.
  test('no celular, as 4 abas aparecem inteiras', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await enterAsGuest(page);
    await page.locator('.bottom-nav').getByRole('button', { name: 'Biblioteca' }).click();
    await page.locator('#library-overview [data-arg="watchlist"]').click(); // a Biblioteca abre na visão geral
    const tabs = page.locator('.library-tabs .library-tab');
    await expect(tabs.first()).toBeVisible(); // depois do leque
    await expect(tabs).toHaveCount(4);
    // 2 colunas, não uma embaixo da outra
    const [first, second] = await tabs.evaluateAll(els => els.slice(0, 2).map(e => e.getBoundingClientRect().top));
    expect(second).toBe(first);
    for (const tab of await tabs.all()) {
      const box = await tab.boundingBox();
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(360);
      expect(await tab.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    }
  });
});

test.describe('Continue assistindo', () => {
  test('mostra a série começada com o próximo episódio; "Ver tudo" leva a Em Andamento', async ({ page }) => {
    await seedSeries(page);
    await enterAsGuest(page);
    const row = page.locator('#continue-row');
    await expect(row).toBeVisible();
    const card = row.locator('.home-card');
    await expect(card).toHaveCount(1);
    await expect(card.locator('.home-card__title')).toHaveText('Série Um');
    await expect(card.locator('.home-card__meta')).toHaveText('T01E02 · 2 restantes');
    await expect(card).toHaveAttribute('aria-label', 'Continuar Série Um, próximo T01E02, 2 restantes');
    // sozinho, o cartão ocupa a largura da fileira (antes ficava com metade e um vazio ao lado)
    const [cardBox, rowBox] = await Promise.all([card.boundingBox(), row.locator('.home-row__list').boundingBox()]);
    expect(cardBox.width).toBeGreaterThan(rowBox.width * 0.95);

    await row.getByRole('button', { name: 'Ver tudo' }).click();
    await expect(page.locator('#view-library')).toBeVisible();
    await expect(page.locator('#tab-andando')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('.up-next-card')).toHaveCount(1);
  });

  test('tocar na série abre os episódios', async ({ page }) => {
    await seedSeries(page);
    await enterAsGuest(page);
    await page.locator('#continue-row .home-card').click();
    await expect(modal(page)).toBeVisible();
    await expect(page.locator('#episodes-section')).toBeVisible();
  });

  // Captação de 2026-12-08 (CineWave): temporada que acabou de estrear ganha selo no pôster, aqui e
  // em Em Andamento; a mesma série sem temporada nova fica sem selo
  for (const [premiere, shows] of [['2026-11-20', true], ['2025-01-10', false]]) {
    test(`selo "Nova temporada" ${shows ? 'quando a T2 estreou há pouco' : 'não aparece com a T2 antiga'}`, async ({ page }) => {
      await page.clock.setFixedTime(new Date(2026, 11, 8, 12, 0));
      await page.route(/\/tmdb\/tv\/1(\?|$)/, route => route.fulfill({ contentType: 'application/json', json: {
        id: 1, name: 'Série Um', number_of_seasons: 2, number_of_episodes: 6,
        seasons: [{ season_number: 1, air_date: '2020-01-01' }, { season_number: 2, air_date: premiere }],
      } }));
      await seedSeries(page);
      await enterAsGuest(page);
      const card = page.locator('#continue-row .home-card');
      await expect(card).toHaveCount(1);
      const badge = card.locator('.new-season-tag');
      if (shows) {
        await expect(badge).toHaveText('Nova temporada');
        await expect(card).toHaveAttribute('aria-label', /, nova temporada$/);
      } else {
        await expect(card.locator('.home-card__meta')).toBeVisible();
        await expect(badge).toHaveCount(0);
      }
      await page.locator('#continue-row').getByRole('button', { name: 'Ver tudo' }).click();
      await expect(page.locator('.up-next-card')).toHaveCount(1);
      await expect(page.locator('.up-next-card .new-season-tag')).toHaveCount(shows ? 1 : 0);
    });
  }

  test('sem série começada, a fileira não aparece', async ({ page }) => {
    await enterAsGuest(page);
    await expect(page.locator('#daily-row')).toBeVisible();
    await expect(page.locator('#continue-row')).toBeHidden();
  });
});

// Acabamento do redesign: quem pede menos movimento não fica vendo a roda girar 4 segundos
test.describe('reduzir movimento', () => {
  test('a roleta mostra o resultado logo, sem 4 segundos de roda parada', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await enterAsGuest(page);
    await page.locator('#tab-mode-roulette').click();
    for (const name of ['Duna', 'Matrix']) {
      await page.locator('#roulette-input').fill(name);
      await page.locator('#roulette-input').press('Enter');
    }
    await page.locator('#btn-girar').click();
    await expect(page.locator('#roulette-winner')).toBeVisible({ timeout: 1800 });
  });

  test('sem a preferência, o giro continua longo', async ({ page }) => {
    await enterAsGuest(page);
    await page.locator('#tab-mode-roulette').click();
    for (const name of ['Duna', 'Matrix']) {
      await page.locator('#roulette-input').fill(name);
      await page.locator('#roulette-input').press('Enter');
    }
    await page.locator('#btn-girar').click();
    await expect(page.locator('#roulette-wheel')).toHaveCSS('transition-duration', '4s');
  });
});

// Toque não deixa o cartão "levantado": os efeitos de hover só valem com mouse
test('no celular, tocar num resultado não deixa o hover preso', async ({ browser }) => {
  const context = await browser.newContext({ viewport: phone, hasTouch: true, isMobile: true });
  // contexto próprio (sem o preparo comum): boas-vindas e abertura já vistas, como nos outros testes
  await context.addInitScript(() => { localStorage.setItem('has_visited', 'true'); sessionStorage.setItem('splash_seen', '1'); });
  const page = await context.newPage();
  await enterAsGuest(page);
  const hoverRules = await page.evaluate(() => {
    const out = [];
    for (const sheet of document.styleSheets) {
      let rules;
      try { rules = sheet.cssRules; } catch { continue; }
      for (const r of rules) if (r.selectorText?.includes(':hover')) out.push(r.selectorText);
    }
    return out;
  });
  expect(hoverRules).toEqual([]);
  await context.close();
});

// Os tipos em abas de texto acima da busca (parte B, 2026-12-05): a atual em branco e negrito, com o
// traço na cor do tipo embaixo, que desliza até a outra. Com Anime e Novela (2026-12-05) são 5: no
// celular a fileira rola de lado, sem barra, e a escolhida fica sempre inteira à vista
for (const [label, viewport] of [['celular', { width: 390, height: 844 }], ['estreito', { width: 320, height: 640 }], ['computador', { width: 1280, height: 800 }]]) {
  test(`tipo em 5 abas acima da busca (${label})`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await enterAsGuest(page);
    const ids = ['#btn-movie', '#btn-tv', '#btn-dorama', '#btn-anime', '#btn-novela'];
    const tabs = ids.map(id => page.locator(id));
    await expect(page.locator('.type-tab')).toHaveText(['Filmes', 'Séries', 'Doramas', 'Animes', 'Novelas']);
    const boxes = await Promise.all(tabs.map(t => t.boundingBox()));
    expect(new Set(boxes.map(b => Math.round(b.y))).size).toBe(1);
    for (const b of boxes) expect(b.height).toBeGreaterThanOrEqual(44); // alvo de toque
    for (const t of tabs) expect(await t.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    // a página não rola de lado; a fileira de abas, se precisar, rola sem barra
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    expect(await page.locator('.type-tabs').evaluate(el => getComputedStyle(el).scrollbarWidth)).toBe('none');
    if (viewport.width >= 1280) for (const b of boxes) expect(b.x + b.width).toBeLessThanOrEqual(viewport.width);
    const underline = page.locator('.type-tabs .nav-underline');
    const center = async (loc) => { const b = await loc.boundingBox(); return b.x + b.width / 2; };
    await expect(underline).toHaveCSS('background-color', 'rgb(255, 201, 77)');
    expect(Math.abs(await center(underline) - await center(tabs[0]))).toBeLessThan(2);
    // pelas setas, como antes; o traço vai junto e troca de cor
    await tabs[0].focus();
    await page.keyboard.press('ArrowRight');
    await expect(tabs[1]).toHaveAttribute('aria-checked', 'true');
    await expect(underline).toHaveCSS('background-color', 'rgb(61, 214, 198)');
    await expect.poll(async () => Math.abs(await center(underline) - await center(tabs[1]))).toBeLessThan(2);
    await expect(tabs[0]).not.toHaveCSS('font-weight', '700');
    // a última (Novelas, coral): inteira à vista, com o traço embaixo dela
    await page.keyboard.press('End');
    await expect(tabs[4]).toHaveAttribute('aria-checked', 'true');
    await expect(underline).toHaveCSS('background-color', 'rgb(255, 140, 105)');
    await expect.poll(async () => Math.abs(await center(underline) - await center(tabs[4]))).toBeLessThan(2);
    const last = await tabs[4].boundingBox();
    expect(last.x).toBeGreaterThanOrEqual(0);
    expect(last.x + last.width).toBeLessThanOrEqual(viewport.width);
  });
}

// Escolhida por código (o tipo salvo da última visita, um link): a aba também aparece inteira
test('tipo vindo do link: a aba de Novelas já aparece inteira no celular estreito', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/?tipo=novela');
  await guestReady(page);
  const tab = page.locator('#btn-novela');
  await expect(tab).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('body')).toHaveAttribute('data-theme', 'novela');
  const box = await tab.boundingBox();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(320);
});
