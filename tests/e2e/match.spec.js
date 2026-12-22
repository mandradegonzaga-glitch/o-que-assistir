import { test, expect, enterAsGuest, modal, openApp, LIST, guestReady, openProfile } from './support/app.js';

const voteAll = async (page, wanted) => {
  for (let i = 0; i < LIST.length; i++) {
    await expect(page.locator('#match-counter')).toHaveText(`${i + 1} de ${LIST.length}`);
    const title = await page.locator('.match-card__title').textContent();
    await page.locator(wanted(title) ? '[data-action="matchYes"]' : '[data-action="matchNo"]').click();
  }
};

const start = async (page, names = ['Ana', 'Bia']) => {
  await enterAsGuest(page);
  await page.locator('#tab-mode-match').click();
  await page.locator('#match-name-1').fill(names[0]);
  await page.locator('#match-name-2').fill(names[1]);
  await page.locator('#btn-match-start').click();
  await expect(page.locator('#match-voting')).toBeVisible();
};

const inviteAs = async (page, name, wanted) => {
  await enterAsGuest(page);
  await page.locator('#tab-mode-match').click();
  await page.locator('#match-name-1').fill(name);
  await page.locator('#btn-match-invite').click();
  await voteAll(page, wanted);
  await expect(page.locator('#match-invite')).toBeVisible();
  return page.locator('#match-link').inputValue();
};

const seeMatches = page => page.locator('#btn-match-see').click(); // do "Deu Match!" para a lista

const freshVisitor = async (page) => {
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
};

test.describe('match', () => {
  test('filtros estreitos: a página sorteada vem vazia e o Match usa a primeira, como o sorteio', async ({ page }) => {
    await page.route(/\/discover\//, route => {
      const pageNumber = new URL(route.request().url()).searchParams.get('page');
      return pageNumber === '1' ? route.fallback() : route.fulfill({ json: { results: [] } });
    });
    await page.addInitScript(() => { Math.random = () => 0.99; }); // a página sorteada nunca é a 1
    await start(page);
    await expect(page.locator('#match-counter')).toHaveText(`1 de ${LIST.length}`);
  });

  test('a tira de pôsteres mostra o voto de quem vota, o atual aceso e não adianta os próximos; a vez da outra pessoa começa limpa', async ({ page }) => {
    await start(page);
    const strip = page.locator('#match-strip > li');
    await expect(strip).toHaveCount(LIST.length);
    // "Quero" é botão: vai na cor do tipo, não no verde de "Já vi" (DESIGN.md, Cor)
    const colors = await page.evaluate(() => {
      const probe = document.createElement('i');
      probe.style.color = 'var(--accent-primary)';
      document.body.append(probe);
      const accent = getComputedStyle(probe).color;
      probe.remove();
      return { accent, yes: getComputedStyle(document.querySelector('.match-vote--yes .match-vote__icon')).backgroundColor };
    });
    expect(colors.yes).toBe(colors.accent);
    await page.locator('[data-action="matchYes"]').click();
    await expect(page.locator('#match-counter')).toHaveText(`2 de ${LIST.length}`);
    await page.locator('[data-action="matchNo"]').click();
    await expect(page.locator('#match-counter')).toHaveText(`3 de ${LIST.length}`);
    await expect(strip.nth(0)).toHaveClass(/is-yes/);
    await expect(strip.nth(1)).toHaveClass(/is-no/);
    await expect(strip.nth(2)).toHaveClass(/is-current/);
    await expect(strip.nth(3).locator('img')).toHaveCount(0);

    await page.locator('[data-action="matchUndo"]').click();
    await expect(strip.nth(1)).toHaveClass(/is-current/);

    for (let i = 1; i < LIST.length; i++) { // termina a vez da Ana a partir do 2º título
      await expect(page.locator('#match-counter')).toHaveText(`${i + 1} de ${LIST.length}`);
      await page.locator('[data-action="matchYes"]').click();
    }
    await page.locator('#btn-match-continue').click();
    await expect(strip.locator('.match-strip__mark')).toHaveCount(0); // a Bia não vê os votos da Ana
    await expect(strip.nth(0)).toHaveClass(/is-current/);
  });

  test('cada pessoa vota sem ver a outra e o resultado traz o que coincidiu', async ({ page }) => {
    await start(page);
    await expect(page.locator('#match-player')).toHaveText('Ana');
    await voteAll(page, t => ['Filme Um', 'Filme Dois'].includes(t));

    await expect(page.locator('#match-pass-name')).toHaveText('Bia');
    await expect(page.locator('#match-voting')).toBeHidden();
    await page.locator('#btn-match-continue').click();

    await expect(page.locator('#match-player')).toHaveText('Bia');
    await voteAll(page, t => ['Filme Dois', 'Filme Três'].includes(t));

    await seeMatches(page);
    await expect(page.locator('#match-result-title')).toHaveText('Deu match!');
    await expect(page.locator('.match-result-item')).toHaveText(['Filme Dois']);
    await expect(page.locator('#btn-match-draw')).toBeHidden();

    await page.locator('.match-result-item').click();
    await expect(modal(page)).toBeVisible();
    await expect(page.locator('#m-title')).toHaveText('Filme Dois');
  });

  test('o primeiro match desbloqueia Par Perfeito, e sem match não', async ({ page }) => {
    await start(page);
    await voteAll(page, t => t === 'Filme Um');
    await page.locator('#btn-match-continue').click();
    await voteAll(page, t => t === 'Filme Um');
    await seeMatches(page);
    await expect(page.locator('#achievement-name')).toHaveText('Par Perfeito');
    const social = await page.evaluate(() => JSON.parse(localStorage.getItem('guest_progress')).social);
    expect(social.matches).toBe(1);
  });

  test('sem coincidência explica e permite recomeçar', async ({ page }) => {
    await start(page);
    await voteAll(page, t => t === 'Filme Um');
    await page.locator('#btn-match-continue').click();
    await voteAll(page, t => t === 'Filme Dois');
    await expect(page.locator('#match-result-title')).toHaveText('Nenhum título em comum');

    await page.locator('#match-result [data-action="matchRestart"]').click();
    await expect(page.locator('#match-setup')).toBeVisible();
  });

  test('vários matches: decidir na roleta gira ali mesmo, só com os matches, sem mexer na Roleta salva', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('roulette_items', JSON.stringify([{ name: 'Minha opção' }, { name: 'Outra minha' }])));
    await start(page);
    await voteAll(page, () => true);
    await page.locator('#btn-match-continue').click();
    await voteAll(page, () => true);

    await page.locator('#btn-celebrate-draw').click(); // do "Deu Match!"
    await expect(page.locator('#match-decide')).toBeVisible();
    await expect(page.locator('#match-decide-note')).toBeHidden(); // todos couberam
    await expect(page.locator('#match-wheel-root .roulette-lights i')).toHaveCount(16);
    await page.locator('#btn-match-spin').click();
    await expect(page.locator('#match-wheel-root')).not.toHaveClass(/is-spinning/, { timeout: 8000 });
    const winner = (await page.locator('#match-decide-winner .roulette-winner__name .sr-only').textContent()).trim();
    expect(LIST.map(t => t.title)).toContain(winner);
    await expect(page.locator('#match-wheel-root canvas.is-lit')).toHaveCount(1);

    await page.locator('#match-decide-winner [data-action="carregarDetalhes"]').click();
    await expect(page.locator('#m-title')).toHaveText(winner);
    await page.keyboard.press('Escape');

    await page.locator('#match-decide [data-action="matchSeeResult"]').click();
    await expect(page.locator('#match-result-title')).toHaveText(`${LIST.length} matches!`);
    await page.locator('#btn-match-draw').click(); // também da lista do resultado
    await expect(page.locator('#match-decide')).toBeVisible();

    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('roulette_items')))).toEqual([{ name: 'Minha opção' }, { name: 'Outra minha' }]);
    await page.locator('#tab-mode-roulette').click();
    await expect(page.locator('#roulette-pool .pool-tag')).toHaveText(['Minha opção', 'Outra minha']);
  });

  test('mais matches do que cabem: entram os 8 mais bem avaliados, e o aviso diz', async ({ page }) => {
    const many = Array.from({ length: 12 }, (_, i) => ({ ...LIST[0], id: 100 + i, title: `Nota ${i}`, name: `Nota ${i}`, poster_path: `/${100 + i}.jpg`, vote_average: i }));
    await page.route(/\/discover\//, route => route.fulfill({ json: { results: many } }));
    await start(page);
    for (const pass of [0, 1]) {
      for (let i = 0; i < many.length; i++) {
        await expect(page.locator('#match-counter')).toHaveText(`${i + 1} de ${many.length}`);
        await page.locator('[data-action="matchYes"]').click();
      }
      if (pass === 0) await page.locator('#btn-match-continue').click();
    }
    await page.locator('#btn-celebrate-draw').click();
    await expect(page.locator('#match-decide-note')).toHaveText('Entram os 8 mais bem avaliados dos 12 matches.');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.locator('#btn-match-spin').click();
    const winner = (await page.locator('#match-decide-winner .roulette-winner__name .sr-only').textContent()).trim();
    expect(Number(winner.replace('Nota ', ''))).toBeGreaterThanOrEqual(4);
  });

  test('com 12 títulos, a tira cabe no celular estreito e no computador', async ({ page }) => {
    const many = Array.from({ length: 12 }, (_, i) => ({ ...LIST[0], id: 100 + i, poster_path: `/${100 + i}.jpg` }));
    await page.route(/\/discover\//, route => route.fulfill({ json: { results: many } }));
    await start(page);
    for (const width of [320, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      const strip = page.locator('#match-strip');
      await expect(strip.locator('li')).toHaveCount(12);
      const box = await strip.evaluate(el => ({ over: el.scrollWidth - el.clientWidth, first: el.firstElementChild.getBoundingClientRect().width }));
      expect(box.over).toBe(0);
      expect(box.first).toBeGreaterThan(14); // ainda dá para ver o pôster
    }
  });

  for (const width of [390, 1280]) {
    test(`a roda do Match cabe sem estourar a largura (${width}px)`, async ({ page }) => {
      await start(page);
      await voteAll(page, () => true);
      await page.locator('#btn-match-continue').click();
      await voteAll(page, () => true);
      await page.setViewportSize({ width, height: 900 });
      await page.locator('#btn-celebrate-draw').click();
      const box = await page.locator('#match-wheel-root').boundingBox();
      expect(box.width).toBeGreaterThan(200);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBe(0);
    });
  }

  test('setas do teclado votam', async ({ page }) => {
    await start(page);
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#match-counter')).toHaveText(`2 de ${LIST.length}`);
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator('#match-counter')).toHaveText(`3 de ${LIST.length}`);
  });

  test('nomes em branco usam um padrão e HTML aparece como texto', async ({ page }) => {
    await start(page, ['', '<b>x</b>']);
    await expect(page.locator('#match-player')).toHaveText('Pessoa 1');
    await voteAll(page, () => false);
    await expect(page.locator('#match-pass-name')).toHaveText('<b>x</b>');
  });

  test('match dá XP', async ({ page }) => {
    await start(page);
    await voteAll(page, () => true);
    await page.locator('#btn-match-continue').click();
    await voteAll(page, () => true);
    await seeMatches(page);
    await openProfile(page, 'Progresso');
    await expect(page.locator('#xp-log')).toContainText('+15 XP · Match');
  });

  test('o modo vai para a URL e o celular não estoura a largura', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await enterAsGuest(page);
    await page.locator('#nav-match').click(); // no celular, pela barra de baixo
    await expect(page.locator('#nav-match')).toHaveAttribute('aria-current', 'page');
    await expect(page).toHaveURL(/modo=match/);
    await page.locator('#btn-match-start').click();
    await expect(page.locator('#match-card img')).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBe(0);
  });
});

// Repasse da etapa 5 (2026-11-11): cartão que segue o dedo, pôster que vira, desfazer e "Deu Match!"
test.describe('Match de arrastar', () => {
  const drag = async (page, dx, { steps = 12 } = {}) => {
    const box = await page.locator('#match-card').boundingBox();
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + 4, { steps });
    return async () => page.mouse.up();
  };

  test('o cartão segue o dedo e mostra o carimbo; curto volta, longo vota', async ({ page }) => {
    await start(page);
    const card = page.locator('#match-card');
    const first = await page.locator('.match-card__title').first().textContent();

    let release = await drag(page, 60);
    const moving = await card.evaluate(el => ({ x: new DOMMatrix(getComputedStyle(el).transform).m41, yes: Number(getComputedStyle(el.querySelector('.match-stamp--yes')).opacity) }));
    expect(moving.x).toBeGreaterThan(40);
    expect(moving.yes).toBeGreaterThan(0.3);
    await release();
    await expect(page.locator('#match-counter')).toHaveText(`1 de ${LIST.length}`);
    await expect.poll(() => card.evaluate(el => new DOMMatrix(getComputedStyle(el).transform).m41)).toBe(0);

    release = await drag(page, -220);
    expect(await card.evaluate(el => Number(getComputedStyle(el.querySelector('.match-stamp--no')).opacity))).toBe(1);
    await release();
    await expect(page.locator('#match-counter')).toHaveText(`2 de ${LIST.length}`);
    await expect(page.locator('.match-card__title').first()).not.toHaveText(first);
  });

  test('tocar no cartão vira e mostra a sinopse', async ({ page }) => {
    await start(page);
    const flip = page.getByRole('button', { name: 'Ver sinopse' });
    await expect(flip).toHaveAttribute('aria-pressed', 'false');
    await page.locator('#match-card').click();
    await expect(flip).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.match-card__overview')).toBeInViewport();
    await flip.click();
    await expect(flip).toHaveAttribute('aria-pressed', 'false');
    // o próximo título começa de frente
    await flip.click();
    await page.locator('[data-action="matchNo"]').click();
    await expect(page.locator('#match-counter')).toHaveText(`2 de ${LIST.length}`);
    await expect(flip).toHaveAttribute('aria-pressed', 'false');
  });

  test('desfazer volta o último voto e apaga o que ele marcou', async ({ page }) => {
    await start(page);
    const undo = page.getByRole('button', { name: 'Desfazer o último voto' });
    await expect(undo).toBeDisabled();
    await page.locator('[data-action="matchYes"]').click();
    await expect(page.locator('#match-counter')).toHaveText(`2 de ${LIST.length}`);
    await undo.click();
    await expect(page.locator('#match-counter')).toHaveText(`1 de ${LIST.length}`);
    await expect(undo).toBeDisabled();
    await voteAll(page, () => false);
    await page.locator('#btn-match-continue').click();
    await expect(undo).toBeDisabled(); // a vez da Bia não volta para os votos da Ana
    await voteAll(page, () => true);
    await expect(page.locator('#match-result-title')).toHaveText('Nenhum título em comum');
  });

  test('"Deu Match!" diz quem e o quê, e a conquista espera ele fechar', async ({ page }) => {
    await start(page);
    await voteAll(page, t => ['Filme Um', 'Filme Dois'].includes(t));
    await page.locator('#btn-match-continue').click();
    await voteAll(page, t => ['Filme Um', 'Filme Dois'].includes(t));

    const celebrate = page.locator('#match-celebrate');
    await expect(celebrate).toBeVisible();
    await expect(page.locator('#match-celebrate-title')).toHaveText('2 matches!');
    // a ordem é a dos cartões, que é sorteada
    await expect(page.locator('#match-celebrate-text')).toHaveText(/^Ana e Bia querem ver Filme (Um e Filme Dois|Dois e Filme Um)\.$/);
    await expect(celebrate.locator('.match-celebrate__poster')).toHaveCount(2);
    await expect(page.locator('#match-celebrate-a')).toHaveText('A'); // as iniciais de quem deu match
    await expect(page.locator('#match-celebrate-b')).toHaveText('B');
    await expect(page.locator('#achievement')).toBeHidden();

    await page.locator('#btn-match-see').click();
    await expect(page.locator('.match-result-item')).toHaveCount(2);
    await expect(page.locator('#achievement-name')).toHaveText('Par Perfeito');
  });

  test('com "reduzir movimento", a tela de match aparece sem animação', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await start(page);
    await voteAll(page, () => true);
    await page.locator('#btn-match-continue').click();
    await voteAll(page, () => true);
    const animations = await page.locator('#match-celebrate').evaluate(el => el.getAnimations({ subtree: true }).length);
    expect(animations).toBe(0);
  });
});

test.describe('match por link', () => {
  test('convidar, responder e devolver o resultado', async ({ page }) => {
    const link = await inviteAs(page, 'Ana', t => ['Filme Um', 'Filme Dois'].includes(t));
    expect(link).toContain('?match=');

    // Segunda pessoa: sem conta, sem tela de entrada nem boas-vindas
    await freshVisitor(page);
    await page.addInitScript(() => localStorage.removeItem('has_visited'));
    await page.goto(link);
    await expect(page.locator('#login-overlay')).toBeHidden();
    await expect(page.locator('#onboarding-overlay')).toBeHidden();
    await expect(page.locator('#match-joined-from')).toHaveText('Ana');
    await page.locator('#match-joined-name').fill('Bia');
    await page.locator('[data-action="matchJoin"]').click();
    await expect(page.locator('#match-player')).toHaveText('Bia');
    await voteAll(page, t => ['Filme Dois', 'Filme Três'].includes(t));

    await seeMatches(page);
    await expect(page.locator('#match-result-title')).toHaveText('Deu match!');
    await expect(page.locator('.match-result-item')).toHaveText(['Filme Dois']);
    const answer = await page.locator('#match-answer-link').inputValue();

    // Volta para a primeira pessoa: resultado pronto
    await page.goto(answer);
    await seeMatches(page);
    await expect(page.locator('#match-result-title')).toHaveText('Deu match!');
    await expect(page.locator('.match-result-item')).toHaveText(['Filme Dois']);
    await expect(page.locator('#match-answer')).toBeHidden();
  });

  test('o tipo do convite vale para quem recebe', async ({ page }) => {
    await enterAsGuest(page);
    await page.locator('#btn-tv').click();
    await page.locator('#tab-mode-match').click();
    await page.locator('#btn-match-invite').click();
    await voteAll(page, () => true);
    await expect(page.locator('#match-invite')).toBeVisible();
    const link = await page.locator('#match-link').inputValue();

    await freshVisitor(page);
    await page.goto(link);
    await expect(page.locator('body')).toHaveAttribute('data-theme', 'tv');
  });

  test('link inválido avisa e não quebra', async ({ page }) => {
    await page.goto('/?match=lixo');
    await expect(page.locator('#toast')).toHaveText(/não é válido/);
    await expect(page.locator('#match-setup')).toBeVisible();
  });

  test('copiar o convite e abrir o email', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    const link = await inviteAs(page, 'Ana', () => true);
    await page.locator('#btn-match-send').click();
    await expect(page.locator('#toast')).toHaveText(/copiado/);
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied).toContain('Ana quer decidir');
    expect(copied).toContain(link);

    // Captura o link de email sem abrir o programa de verdade
    await page.evaluate(() => {
      document.addEventListener('click', (e) => {
        const link = e.target.closest('a[href^="mailto:"]');
        if (!link) return;
        e.preventDefault();
        window.__mailto = link.href;
      }, true);
    });
    await page.locator('#match-email').fill('bia@exemplo.com');
    await page.locator('[data-action="matchEmailInvite"]').click();

    const mailto = new URL(await page.evaluate(() => window.__mailto));
    expect(decodeURIComponent(mailto.pathname)).toBe('bia@exemplo.com');
    expect(mailto.searchParams.get('subject')).toBe('Ana te chamou para um Match');
    expect(mailto.searchParams.get('body')).toContain(link);
  });

  test('nome com HTML aparece como texto para quem recebe', async ({ page }) => {
    const link = await inviteAs(page, '<img src=x>', () => true);
    await freshVisitor(page);
    await page.goto(link);
    await expect(page.locator('#match-joined-from')).toHaveText('<img src=x>');
    await expect(page.locator('#match-joined img')).toHaveCount(0);
  });

  test('recomeçar sai do link', async ({ page }) => {
    const link = await inviteAs(page, 'Ana', () => true);
    await freshVisitor(page);
    await page.goto(link);
    await page.locator('[data-action="matchJoin"]').click();
    await voteAll(page, () => true);
    await seeMatches(page);
    await page.locator('#match-result [data-action="matchRestart"]').click();
    await expect(page).not.toHaveURL(/match=/);
    await expect(page.locator('#match-setup')).toBeVisible();
  });
});

test.describe('lista do Match', () => {
  async function playLocal(page, wanted) {
    await start(page);
    await voteAll(page, wanted);
    await page.locator('#btn-match-continue').click();
    await voteAll(page, wanted);
    await seeMatches(page);
    await page.locator('#match-result [data-action="matchRestart"]').click();
  }

  test('guarda o que deu match, com quem, e abre o título', async ({ page }) => {
    await playLocal(page, t => ['Filme Um', 'Filme Dois'].includes(t));
    const history = page.locator('#match-history');
    await expect(history).toBeVisible();
    await expect(history.locator('.match-history__meta')).toHaveText(/^Com Ana e Bia ·\s\d{1,2} de \w+/);
    await expect(history.locator('.match-history__title')).toHaveCount(2);
    await history.locator('.match-history__title', { hasText: 'Filme Dois' }).click();
    await expect(modal(page)).toBeVisible();
    await expect(page.locator('#m-title')).toHaveText('Filme Dois');
  });

  test('sem match, nada entra na lista', async ({ page }) => {
    await start(page);
    await voteAll(page, t => t === 'Filme Um');
    await page.locator('#btn-match-continue').click();
    await voteAll(page, t => t === 'Filme Dois');
    await page.locator('#match-result [data-action="matchRestart"]').click();
    await expect(page.locator('#match-history')).toBeHidden();
  });

  test('salva todos em Quero Assistir, sem repetir', async ({ page }) => {
    await playLocal(page, t => ['Filme Um', 'Filme Dois'].includes(t));
    await page.locator('[data-action="matchHistorySave"]').click();
    await expect(page.locator('#toast')).toHaveText('2 títulos salvos em Quero Assistir');
    await page.locator('[data-action="matchHistorySave"]').click();
    await expect(page.locator('#toast')).toHaveText('Esses títulos já estão em Quero Assistir.');
  });

  test('apagar tem desfazer', async ({ page }) => {
    await playLocal(page, t => t === 'Filme Um');
    await page.locator('[data-action="matchHistoryRemove"]').click();
    await expect(page.locator('#match-history')).toBeHidden();
    await page.locator('#undo-toast-btn').click();
    await expect(page.locator('#match-history .match-history__title')).toHaveText(['Filme Um']);
  });

  test('a lista continua depois de recarregar', async ({ page }) => {
    await playLocal(page, t => t === 'Filme Três');
    await page.reload();
    await guestReady(page); // convidado entra de novo; a lista fica no aparelho
    await page.locator('#tab-mode-match').click();
    await expect(page.locator('#match-history .match-history__title')).toHaveText(['Filme Três']);
  });
});

test.describe('lista do Match com conta', () => {
  test.use({ logged: true });

  test('grava nos dados da conta, não no aparelho', async ({ page }) => {
    await openApp(page);
    await page.locator('#tab-mode-match').click();
    await page.locator('#btn-match-start').click();
    await voteAll(page, t => t === 'Filme Um');
    await page.locator('#btn-match-continue').click();
    await voteAll(page, t => t === 'Filme Um');
    await seeMatches(page);
    const saved = await page.evaluate(() => ({
      account: window.__db.user_metadata.matchHistory,
      device: localStorage.getItem('guest_match_history'),
    }));
    expect(saved.account).toHaveLength(1);
    expect(saved.account[0]).toMatchObject({ with: 'Pessoa 1 e Pessoa 2', type: 'movie' });
    expect(saved.device).toBeNull();
  });
});
