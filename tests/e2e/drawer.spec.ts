import { controls, drawerId, expect, HEBREW, idle, isMobile, note, open, overflow, overlaps, settle, shot, smallTargets, stopwatch, test, textFaults } from './fixtures';

const FIGURES = { rashi: 'Rashi', rambam: 'Rambam (Maimonides)', 'vilna-gaon': 'Vilna Gaon (Gra)', 'baal-shem-tov': 'Baal Shem Tov', 'rav-kook': 'Rav Kook' };

test.describe('Gate 3: drawer and search', () => {
  test('each figure opens within 500ms', async ({ page }) => {
    const id = drawerId(page);
    await open(page, '/?view=atlas');
    for (const [scholar, name] of Object.entries(FIGURES)) {
      const watch = await stopwatch(page, 'click', `document.querySelector('[data-testid=${id}] h2')?.textContent.startsWith(${JSON.stringify(name)})`);
      await page.locator(`[data-testid=famous-chip][data-scholar-id=${scholar}]`).click();
      const ms = await watch.took();
      note(`${scholar}, ms`, Math.round(ms));
      expect(ms).toBeLessThanOrEqual(500);
      await expect(page).toHaveURL(`/?view=atlas&sel=scholar:${scholar}`);
      await page.getByTestId('drawer-close').click();
      await expect(page.getByTestId(id)).toHaveCount(0);
      await expect(page).toHaveURL('/?view=atlas');
    }
  });

  test('search answers within 300ms in both languages', async ({ page }) => {
    await open(page, '/?view=atlas');
    const box = page.getByTestId('atlas-search');
    for (const [query, entity] of [['Rashi', 'scholar:rashi'], ['Maimonides', 'scholar:rambam'], ['רמב״ם', 'scholar:rambam'], ['Vilna', 'center:vilna'], ['Mishneh Torah', 'work:mishneh-torah']]) {
      await box.click();
      const watch = await stopwatch(page, 'input', `document.querySelector('[data-testid=search-result][data-entity="${entity}"]:not([data-group="Start with"])')`);
      await box.fill(query);
      const ms = await watch.took();
      note(`${query}, ms`, Math.round(ms));
      expect(ms).toBeLessThanOrEqual(300);
      if (isMobile(page)) expect(await smallTargets(page)).toEqual([]);
      if (query === 'Rashi') await shot(page, 'search');
      await page.locator(`[data-testid=search-result][data-entity="${entity}"]`).click();
      await expect(page.getByTestId(drawerId(page))).toHaveAttribute('data-entity', entity);
    }
  });

  test('scholar, center and book: readable, unclipped, dismissed two ways', async ({ page }) => {
    const id = drawerId(page);
    for (const [sel, name, picture] of [['scholar:rashi', /^Rashi/, isMobile(page) ? 'mobile-sheet' : 'drawer-scholar'], ['center:troyes', /^Troyes/, 'drawer-center'], ['work:mishneh-torah', /^Mishneh Torah/, 'drawer-work']] as const) {
      await open(page, `/?view=atlas&sel=${sel}`);
      const drawer = page.getByTestId(id);
      await expect(drawer.locator('h2')).toHaveText(name);
      expect((await page.getByTestId('drawer-body').innerText()).length).toBeGreaterThan(80);
      await settle(page);
      const { faults, least } = await textFaults(page, `[data-testid=${id}]`);
      note(`${sel}, lowest contrast`, least.toFixed(2));
      expect(faults).toEqual([]);
      const box = (await drawer.boundingBox())!;
      const { width, height } = page.viewportSize()!;
      expect(box.x + box.width).toBeLessThanOrEqual(width + 1);
      expect(box.y + box.height).toBeLessThanOrEqual(height + 1);
      if (!isMobile(page)) expect(box.width).toBeGreaterThanOrEqual(380);
      if (!isMobile(page)) expect(box.width).toBeLessThanOrEqual(400);
      expect(await page.getByTestId('drawer-body').evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(1);
      expect(await overflow(page)).toBeLessThanOrEqual(1);
      expect(overlaps(await controls(page)), 'controls clear of each other').toEqual([]);
      await shot(page, picture);
      await page.keyboard.press('Escape');
      await expect(drawer).toHaveCount(0);
      await page.goBack();
      await expect(drawer).toHaveAttribute('data-entity', sel);
      await page.getByTestId('drawer-close').click();
      await expect(drawer).toHaveCount(0);
    }
  });

  test('links stay in the drawer, and Back retraces them', async ({ page }) => {
    const drawer = page.getByTestId(drawerId(page));
    await open(page, '/?view=atlas&sel=scholar:rashi');
    await expect(page.getByTestId('drawer-back')).toHaveCount(0);
    await drawer.locator('[data-testid=entity-link][data-entity="center:troyes"]').click();
    await expect(page).toHaveURL('/?view=atlas&sel=center:troyes');
    await drawer.locator('[data-testid=entity-link][data-entity="scholar:rashi"]').click();
    await expect(page).toHaveURL('/?view=atlas&sel=scholar:rashi');
    await page.getByTestId('drawer-back').click();
    await expect(drawer).toHaveAttribute('data-entity', 'center:troyes');
    await page.getByTestId('drawer-back').click();
    await expect(drawer).toHaveAttribute('data-entity', 'scholar:rashi');
    await expect(page.getByTestId('drawer-back')).toHaveCount(0);
  });

  test('a reload brings everything back', async ({ page }) => {
    for (const url of ['/?view=atlas&sel=scholar:rashi', '/?view=atlas&sel=scholar:rav-kook&gen=2&lang=he']) {
      await open(page, url);
      const state = async () => [await page.getByTestId(drawerId(page)).getAttribute('data-entity'), await page.getByTestId('map-arc').count(), await page.getByTestId(drawerId(page)).locator('h2').innerText()];
      const before = await state();
      await page.reload();
      await page.locator('[data-testid=app][data-ready=true]').waitFor();
      await idle(page);
      await expect(page).toHaveURL(url);
      expect(await state()).toEqual(before);
    }
  });

  test('entries with nothing recorded say so', async ({ page }) => {
    await open(page, '/?view=atlas');
    const [scholar, work] = await page.evaluate(async () => {
      const get = async (f: string) => (await fetch(`/data/${f}.json`)).json();
      const [s, e, w] = await Promise.all([get('scholars'), get('edges'), get('works')]);
      const linked = new Set(e.flatMap((x: { from: string; to: string }) => [x.from, x.to]));
      return [s.find((x: { id: string }) => !linked.has(x.id)).id, w.find((x: { commentaryCount: number }) => !x.commentaryCount).id];
    });
    await open(page, `/?view=atlas&sel=scholar:${scholar}`);
    await expect(page.getByTestId('drawer-body')).toContainText('No teachers or students recorded.');
    await expect(page.getByTestId('generation')).toHaveCount(0);
    await open(page, `/?view=atlas&sel=work:${work}`);
    await expect(page.getByTestId('drawer-body')).toContainText('No commentaries recorded.');
    expect(await page.getByTestId('map-arc').count()).toBe(0);
  });

  test('works from the keyboard', async ({ page }) => {
    test.skip(isMobile(page), 'needs a keyboard');
    await open(page, '/');
    await page.keyboard.press('Tab');
    await expect(page.getByTestId('story-skip')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL('/?view=atlas');
    await page.keyboard.press('/');
    await expect(page.getByTestId('atlas-search')).toBeFocused();
    await page.keyboard.type('Rashi');
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('detail-drawer')).toHaveAttribute('data-entity', 'scholar:rashi');
    await expect(page.locator('[data-testid=detail-drawer] h2')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('detail-drawer')).toHaveCount(0);
    for (const testid of ['timeline-bar', 'atlas-controls', 'lang-toggle']) await expect(page.getByTestId(testid)).toBeVisible();
  });

  test('titles keep to one language', async ({ page }) => {
    const title = page.getByTestId(drawerId(page)).locator('h2');
    for (const sel of ['scholar:rashi', 'center:troyes', 'work:mishneh-torah']) {
      await open(page, `/?view=atlas&sel=${sel}`);
      await expect(title).toHaveText(/[a-z]/i);
      await expect(page.getByTestId(drawerId(page)).locator('header')).not.toHaveText(HEBREW);
      await open(page, `/?view=atlas&sel=${sel}&lang=he`);
      await expect(title).toHaveText(HEBREW);
      await expect(title).not.toHaveText(/[a-z]/i);
      await expect(title).not.toHaveAttribute('data-lang-fallback');
    }
  });

  test('English shows no Hebrew in lists or controls', async ({ page }) => {
    await open(page, '/?view=atlas&sel=scholar:rashi');
    for (const text of await page.locator('[data-testid=entity-link] .title').allInnerTexts()) expect(text).not.toMatch(HEBREW);
  });

  test('sheet: drags between its stops and leaves the controls clear', async ({ page }) => {
    test.skip(!isMobile(page), 'phones only');
    await open(page, '/?view=atlas&sel=scholar:rashi');
    const sheet = page.getByTestId('mobile-sheet');
    const { height } = page.viewportSize()!;
    const check = async (state: string, most: number) => {
      await expect(sheet).toHaveAttribute('data-state', state);
      await settle(page);
      const box = (await sheet.boundingBox())!;
      note(`${state}, share of screen`, (box.height / height).toFixed(2));
      expect(box.height / height).toBeLessThanOrEqual(most);
      expect(box.y + box.height).toBeLessThanOrEqual(height + 1);
      for (const other of ['atlas-controls', 'timeline-bar', 'atlas-search', 'lang-toggle']) {
        const o = (await page.getByTestId(other).boundingBox())!;
        expect(o.y + o.height, `${other} clear of the sheet`).toBeLessThanOrEqual(box.y);
      }
      expect(await smallTargets(page)).toEqual([]);
      expect(await overflow(page)).toBeLessThanOrEqual(1);
      await shot(page, `sheet-${state}`);
      return box;
    };
    const cdp = await page.context().newCDPSession(page);
    const drag = async (by: number) => {
      const b = (await sheet.boundingBox())!;
      const [x, y] = [b.x + b.width / 2, b.y + 14];
      const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', at: number) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: at }] });
      await send('touchStart', y);
      for (let i = 1; i <= 8; i++) {
        await send('touchMove', y + (by * i) / 8);
        await page.waitForTimeout(16);
      }
      await page.waitForTimeout(60);
      await send('touchMove', y + by);
      await send('touchEnd', y + by);
    };
    const half = await check('half', 0.6);
    await drag(-(height * 0.3));
    const full = await check('full', 0.85);
    expect(full.height).toBeGreaterThan(half.height);
    await drag(height * 0.34);
    await check('half', 0.6);
    await drag(height * 0.34);
    await check('peek', 0.45);
    await drag(110);
    await expect(sheet).toHaveCount(0);
    await expect(page).toHaveURL('/?view=atlas');
    const hit = await page.evaluate(() => !!document.elementFromPoint(innerWidth / 2, innerHeight * 0.6)?.closest('[data-testid=atlas-interactive]'));
    expect(hit).toBe(true);
  });
});
