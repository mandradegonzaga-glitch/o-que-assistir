// Avatar da conta: desenho montado ou foto (src/app/avatarMaker.js)
import { test, expect, openApp, enterAsGuest, openProfile } from './support/app.js';

// Metade vermelha, metade azul, deitada: dá para saber que pedaço ficou no círculo
const halves = page => page.evaluate(() => {
  const canvas = Object.assign(document.createElement('canvas'), { width: 800, height: 400 });
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f00'; ctx.fillRect(0, 0, 400, 400);
  ctx.fillStyle = '#00f'; ctx.fillRect(400, 0, 400, 400);
  return canvas.toDataURL('image/png').split(',')[1];
});
const choosePhoto = async page => page.locator('#avatar-file').setInputFiles({ name: 'eu.png', mimeType: 'image/png', buffer: Buffer.from(await halves(page), 'base64') });

const openMaker = async page => {
  await openProfile(page);
  await page.getByRole('button', { name: 'Mudar avatar ou foto' }).click();
  await expect(page.locator('#modal-avatar')).toBeVisible();
};
const saveAvatar = page => page.locator('[data-action="saveAvatar"]').click();
const saved = page => page.evaluate(() => window.__db.profiles[0].avatar_url);
const files = page => page.evaluate(() => Object.keys(window.__db.files || {}));
// Cor (só qual canal manda) nas bordas esquerda e direita da foto guardada
const savedSides = page => page.evaluate(async () => {
  const image = new Image();
  [image.src] = Object.values(window.__db.files);
  await image.decode();
  const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height });
  const ctx = canvas.getContext('2d');
  ctx.drawImage(image, 0, 0);
  const side = x => { const [r, , b] = ctx.getImageData(x, image.height / 2, 1, 1).data; return r > b ? 'vermelho' : 'azul'; };
  return { type: image.src.slice(5, 15), size: [image.width, image.height], left: side(4), right: side(image.width - 5) };
});

test.describe('avatar com conta', () => {
  test.use({ logged: true });

  test('monta um desenho: aparece no topo e no perfil, e continua depois de recarregar', async ({ page }) => {
    await openApp(page);
    await openMaker(page);
    await page.getByRole('tab', { name: 'Cabelo' }).click();
    await page.getByRole('radio', { name: 'Black power' }).click();
    await page.getByRole('radio', { name: 'Ruivo' }).click();
    await page.getByRole('tab', { name: 'Óculos' }).click();
    await page.getByRole('radio', { name: '3D' }).click();
    const drawing = await page.locator('#avatar-preview').innerHTML();
    await saveAvatar(page);

    await expect(page.locator('#modal-avatar')).toBeHidden();
    await expect(page.locator('#toast')).toHaveText('Avatar salvo');
    const face = id => page.locator(`${id} .avatar__face`).innerHTML();
    expect(await face('#profile-avatar-large')).toBe(drawing);
    expect(await face('#user-avatar')).toBe(drawing);

    await page.reload();
    await expect(page.locator('#user-avatar .avatar-drawing')).toBeVisible();
    expect(await face('#user-avatar')).toBe(drawing);
    // Abrir de novo começa do avatar salvo
    await openMaker(page);
    expect(await page.locator('#avatar-preview').innerHTML()).toBe(drawing);
  });

  for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 800 }]) {
    test(`trocar de parte não muda a janela de tamanho, e nada sai pela lateral (${viewport.width}px)`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await openApp(page);
      await openMaker(page);
      const content = page.locator('#modal-avatar .modal-content');
      const heights = [];
      for (const tab of await page.locator('#avatar-parts [role="tab"]').all()) {
        await tab.click();
        await expect(tab).toBeInViewport({ ratio: 1 }); // a fileira rola até a escolhida
        heights.push(await content.evaluate(el => el.offsetHeight));
        expect(await content.evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0);
      }
      await page.getByRole('tab', { name: 'Foto' }).click();
      heights.push(await content.evaluate(el => el.offsetHeight));
      expect([...new Set(heights)]).toHaveLength(1);
    });
  }

  test('pelo teclado: a seta escolhe a peça ao lado sem perder o foco', async ({ page }) => {
    await openApp(page);
    await openMaker(page);
    await page.getByRole('tab', { name: 'Boca' }).click();
    await page.getByRole('radio', { name: 'Sorriso', exact: true }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('radio', { name: 'Risada' })).toBeFocused();
    await expect(page.getByRole('radio', { name: 'Risada' })).toHaveAttribute('aria-checked', 'true');
  });

  test('"Ao acaso" troca o desenho; Cancelar não salva nada', async ({ page }) => {
    await openApp(page);
    await openMaker(page);
    const before = await page.locator('#avatar-preview').innerHTML();
    await page.getByRole('button', { name: 'Ao acaso' }).click();
    expect(await page.locator('#avatar-preview').innerHTML()).not.toBe(before);
    await page.locator('#modal-avatar').getByRole('button', { name: 'Cancelar' }).click();
    await expect(page.locator('#modal-avatar')).toBeHidden();
    expect(await saved(page)).toBeUndefined();
    await expect(page.locator('#user-avatar')).toHaveText('P');
  });

  test('foto: ajusta no círculo, vai pequena, e trocar ou tirar apaga a anterior', async ({ page }) => {
    await openApp(page);
    await openMaker(page);
    await page.getByRole('tab', { name: 'Foto' }).click();
    await choosePhoto(page);
    const crop = page.locator('#avatar-crop');
    await expect(crop).toBeVisible();
    // Arrasta a foto para a direita: aparece o lado esquerdo dela
    const box = await crop.boundingBox();
    await page.mouse.move(box.x + 60, box.y + 110);
    await page.mouse.down();
    await page.mouse.move(box.x + 210, box.y + 110, { steps: 5 });
    await page.mouse.up();
    await saveAvatar(page);

    await expect(page.locator('#toast')).toHaveText('Foto salva');
    await expect(page.locator('#user-avatar img')).toBeVisible();
    await expect(page.locator('#profile-avatar-large img')).toBeVisible();
    const [first] = await files(page);
    expect(first).toMatch(/^u1\/[\w-]+\.jpg$/); // na pasta da pessoa: é o que o servidor aceita
    expect(await saved(page)).toBe(`photo:${first}`);
    expect(await savedSides(page)).toEqual({ type: 'image/jpeg', size: [320, 320], left: 'vermelho', right: 'vermelho' });

    // Pelo teclado, a seta leva para o outro lado da foto
    await page.getByRole('button', { name: 'Mudar avatar ou foto' }).click();
    await expect(page.locator('#avatar-photo img')).toBeVisible(); // abre na foto atual
    await choosePhoto(page);
    await crop.focus();
    for (let i = 0; i < 12; i++) await page.keyboard.press('ArrowRight');
    await saveAvatar(page);
    await expect.poll(async () => (await files(page)).length).toBe(1);
    await expect.poll(() => files(page)).not.toEqual([first]);
    expect(await savedSides(page)).toMatchObject({ left: 'azul', right: 'azul' });

    await page.getByRole('button', { name: 'Mudar avatar ou foto' }).click();
    await page.getByRole('button', { name: 'Voltar para a inicial do nome' }).click();
    await expect(page.locator('#user-avatar')).toHaveText('P');
    await expect.poll(() => files(page)).toEqual([]);
    expect(await saved(page)).toBeNull();
  });

  test('aproximar mostra um pedaço menor da foto', async ({ page }) => {
    await openApp(page);
    await openMaker(page);
    await page.getByRole('tab', { name: 'Foto' }).click();
    await choosePhoto(page);
    const redShare = () => page.locator('#avatar-crop').evaluate(canvas => {
      const { data } = canvas.getContext('2d').getImageData(0, 160, 320, 1);
      return data.filter((value, i) => i % 4 === 0 && value > 128).length;
    });
    await page.locator('#avatar-crop').press('ArrowRight'); // tira o meio da foto do centro
    const before = await redShare();
    await page.getByLabel('Aproximar').fill('4');
    expect(await redShare()).toBeLessThan(before);
  });

  test('arquivo que não é foto avisa; sem foto escolhida não há o que salvar', async ({ page }) => {
    await openApp(page);
    await openMaker(page);
    await page.getByRole('tab', { name: 'Foto' }).click();
    await expect(page.locator('#avatar-save')).toBeDisabled();
    await page.locator('#avatar-file').setInputFiles({ name: 'x.png', mimeType: 'image/png', buffer: Buffer.from('nada') });
    await expect(page.locator('#toast')).toHaveText(/Não consegui abrir essa foto/);
    await expect(page.locator('#avatar-crop-box')).toBeHidden();
    await expect(page.locator('#avatar-save')).toBeDisabled();
    await page.getByRole('tab', { name: 'Montar' }).click();
    await expect(page.locator('#avatar-save')).toBeEnabled();
  });

  for (const [failure, message] of [['failUpload', /Não foi possível enviar a foto/], ['failUpdate', /Não foi possível salvar o avatar/]]) {
    test(`falha ao salvar (${failure}): avisa, e a foto escolhida continua na tela`, async ({ page }) => {
      await openApp(page);
      await openMaker(page);
      await page.getByRole('tab', { name: 'Foto' }).click();
      await choosePhoto(page);
      await expect(page.locator('#avatar-crop')).toBeVisible();
      await page.evaluate(name => { window.__TEST[name] = true; }, failure);
      await saveAvatar(page);
      await expect(page.locator('#toast')).toHaveText(message);
      await expect(page.locator('#avatar-crop')).toBeVisible();
      await expect(page.locator('#user-avatar')).toHaveText('P');
      // Tentar de novo funciona, e não sobra foto do envio que falhou
      await page.evaluate(name => { window.__TEST[name] = false; }, failure);
      await saveAvatar(page);
      await expect(page.locator('#user-avatar img')).toBeVisible();
      await expect.poll(async () => (await files(page)).length).toBe(1);
    });
  }

  test('amigos: a foto e o desenho de cada um; sem conseguir baixar, a inicial', async ({ page }) => {
    const friend = (id, name, avatar) => ({ friendship_id: `f-${id}`, other_id: id, username: id, display_name: name, avatar_url: avatar, status: 'accepted', direction: 'sent' });
    await page.addInitScript(friends => {
      window.__seed = {
        friends,
        files: { 'u2/a.jpg': 'data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACwAAAAAAQABAAACAkQBADs=' },
        profiles: { u2: { username: 'u2', display_name: 'Bia', avatar_url: 'photo:u2/a.jpg', roulette_wins: 0, history: [], watchlist: [], badges: [] } },
      };
    }, [friend('u2', 'Bia', 'photo:u2/a.jpg'), friend('u3', 'Cau', 'drawn:hair=afro'), friend('u4', 'Duda', 'photo:u4/sumiu.jpg'), friend('u5', 'Eva', 'https://fora.dev/a.jpg')]);
    await openApp(page);
    await page.locator('#btn-friends').click();
    const circle = name => page.locator('#friends-list .friend-circle', { hasText: name }).locator('.avatar');
    await expect(circle('Bia').locator('img')).toBeVisible();
    await expect(circle('Cau').locator('.avatar-drawing')).toBeVisible();
    await expect(circle('Duda')).toHaveText('D');
    await expect(circle('Eva')).toHaveText('E');
    await expect(page.locator('#friends-list img')).toHaveCount(1);

    await page.locator('#friends-list .friend-circle', { hasText: 'Bia' }).click();
    await expect(page.locator('#friend-faces img')).toBeVisible();
  });
});

test('convidado: o círculo não abre o montador', async ({ page }) => {
  await enterAsGuest(page);
  await openProfile(page);
  await expect(page.locator('#profile-avatar')).toBeDisabled();
  await expect(page.locator('.profile-head__edit')).toBeHidden();
});
