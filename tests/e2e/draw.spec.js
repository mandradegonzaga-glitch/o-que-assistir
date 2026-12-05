// Sorteio em pilha de pôsteres, como no O que jogar (parte C, 2026-12-05; src/ui/drawStack.js).
// Antes (etapa 5b) era um baralho de ingressos.
import { test, expect, enterAsGuest, modal, LIST } from './support/app.js';

const stage = page => page.locator('#draw-stage');

test.beforeEach(async ({ page }) => {
  // Registra as vibrações (o navegador de teste não vibra)
  await page.addInitScript(() => {
    window.__vibrations = [];
    navigator.vibrate = pattern => { window.__vibrations.push(pattern); return true; };
  });
});

test('os pôsteres caem na pilha, o sorteado fica por cima, ganha o canhoto e dá lugar à página do título', async ({ page }) => {
  await enterAsGuest(page);
  await page.locator('#btn-sortear').click();
  await expect(stage(page)).toBeVisible();
  await expect(stage(page).locator('.draw-stage__caption')).toHaveText('Sorteando…');
  // Pôsteres da mesma lista (5 títulos no teste): o sorteado e os outros 4, ele por último
  const shots = stage(page).locator('.draw-shot');
  await expect(shots).toHaveCount(5);
  await expect(shots.last()).toHaveClass(/draw-shot--chosen/);
  // Endireita, mostra o nome e o canhoto antes de abrir a página dele
  await expect(stage(page).locator('.draw-stack')).toHaveClass(/is-settled/);
  await expect(stage(page).locator('.draw-shot__stub')).toHaveText('Sessão de hoje');
  const name = await stage(page).locator('.draw-stage__caption').textContent();
  expect(name).toMatch(/^Filme /);
  const chosen = LIST.find(i => i.title === name);
  await expect(stage(page).locator('.draw-shot--chosen img')).toHaveAttribute('src', new RegExp(`/${chosen.id}\\.jpg$`));
  await expect(modal(page)).toBeVisible();
  await expect(page.locator('#m-title')).toHaveText(name);
  await expect(stage(page)).toBeHidden();
  expect(await page.evaluate(() => window.__vibrations)).toEqual([15]);
});

// 2026-12-05: a pilha esperava os detalhes do sorteado (só servem para a página dele) e a tela
// ficava escura e parada por até 0,8 s depois do clique
test('a pilha começa sem esperar os detalhes do sorteado, que chegam durante a animação', async ({ page }) => {
  let release;
  const held = new Promise(resolve => { release = resolve; });
  await enterAsGuest(page);
  await page.route(/\/tmdb\/(movie|tv)\/\d+\?/, async route => { await held; await route.fallback(); });
  await page.locator('#btn-sortear').click();
  await expect(stage(page).locator('.draw-shot')).toHaveCount(5);
  await expect(stage(page).locator('.draw-stack')).toHaveClass(/is-dropping/);
  release();
  await expect(modal(page)).toBeVisible();
  await expect(page.locator('#m-title')).toHaveText(/^Filme /);
});

// 2026-12-05, achado do usuário: no clique aparecia um cartão quase invisível e os pôsteres só caíam
// depois de baixar todas as imagens (~0,75 s com rede de verdade). Agora o ingresso da marca aparece
// no clique e os pôsteres caem assim que a lista chega; cada um mostra o verso do ingresso até a
// imagem dele carregar.
test('logo depois do clique, o ingresso da marca já está onde os pôsteres vão cair', async ({ page }) => {
  let release;
  const held = new Promise(resolve => { release = resolve; });
  await enterAsGuest(page);
  await page.route('**/functions/v1/tmdb/discover/**', async route => { await held; await route.fallback(); });
  await page.locator('#btn-sortear').click();
  const ticket = stage(page).locator('.draw-stack > .ticket-back');
  await expect(ticket).toBeVisible();
  await expect(ticket).toContainText('Sessão de hoje');
  await expect(ticket).toHaveCSS('opacity', '1');
  release();
  await expect(modal(page)).toBeVisible();
});

test('os pôsteres caem sem esperar as imagens; cada um mostra o ingresso até a imagem chegar', async ({ page }) => {
  let release;
  const held = new Promise(resolve => { release = resolve; });
  await enterAsGuest(page);
  await page.route('**/image.tmdb.org/**/w342/**', async route => { await held; await route.fallback(); });
  await page.locator('#btn-sortear').click();
  await expect(stage(page).locator('.draw-stack')).toHaveClass(/is-dropping/);
  const first = stage(page).locator('.draw-shot').first();
  await expect(first.locator('.ticket-back')).toBeVisible();
  await expect(first.locator('img')).toHaveCSS('opacity', '0');
  release();
  await expect(modal(page)).toBeVisible();
});

test('um título da blacklist não aparece nem de relance na pilha', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('blacklist', JSON.stringify([2])));
  await enterAsGuest(page);
  await page.locator('#btn-sortear').click();
  const shots = stage(page).locator('.draw-shot');
  await expect(shots).toHaveCount(4);
  await expect(stage(page).locator('.draw-shot img[src$="/2.jpg"]')).toHaveCount(0);
  await expect(modal(page)).toBeVisible();
});

test('"Sortear outro" também passa pela pilha, por cima da página do título', async ({ page }) => {
  await enterAsGuest(page);
  await page.locator('#btn-sortear').click();
  await expect(modal(page)).toBeVisible();
  await expect(stage(page)).toBeHidden();
  await page.locator('#btn-sortear-outro').click();
  await expect(stage(page)).toBeVisible();
  await expect(stage(page)).toBeHidden();
  await expect(modal(page)).toBeVisible();
  expect(await page.evaluate(() => window.__vibrations.length)).toBe(2);
});

test('sem nada para sortear, a pilha some e avisa', async ({ page }) => {
  await page.route('**/functions/v1/tmdb/**/discover/**', route => route.fulfill({ json: { results: [] } }));
  await enterAsGuest(page);
  await page.locator('#btn-sortear').click();
  await expect(page.locator('#toast')).toContainText('Nada encontrado');
  await expect(stage(page)).toBeHidden();
  await expect(modal(page)).toBeHidden();
  expect(await page.evaluate(() => window.__vibrations)).toEqual([]);
});

test('com "reduzir movimento", abre o sorteado direto, sem pilha', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await enterAsGuest(page);
  await page.locator('#btn-sortear').click();
  await expect(modal(page)).toBeVisible();
  expect(await stage(page).count()).toBe(0);
});
