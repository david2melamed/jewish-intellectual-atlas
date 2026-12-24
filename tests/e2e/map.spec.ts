import { controls, expect, HEBREW, idle, isMobile, labels, note, open, overflow, overlaps, settle, shot, smallTargets, test, textFaults } from './fixtures';
import type { Page } from '@playwright/test';

const arcs = (page: Page) => page.getByTestId('map-arc');
const map = (page: Page) => page.getByTestId('atlas-interactive');
const opacities = (page: Page, active: boolean) => page.locator(`[data-testid=map-arc][data-active=${active}]`).evaluateAll((els) => els.map((e) => Number(getComputedStyle(e).opacity)));
async function zoomToEurope(page: Page) {
  const { width, height } = page.viewportSize()!;
  // Wheel over central Europe, which stays under the pointer.
  await page.waitForTimeout(950); // the wheel is ignored just after leaving the story
  await map(page).evaluate(
    (el, [x, y]) => el.querySelector('svg')!.dispatchEvent(new WheelEvent('wheel', { deltaY: innerWidth < 768 ? -1500 : -1000, clientX: x, clientY: y, bubbles: true, cancelable: true })),
    [width * 0.45, height * (width < 768 ? 0.45 : 0.4)],
  );
  await page.waitForTimeout(400);
  await idle(page);
  await settle(page);
}

test.describe('Gate 2: map', () => {
  test('at rest: no lines, a quiet set of English names, none overlapping', async ({ page }) => {
    await open(page, '/?view=atlas');
    await settle(page);
    expect(await arcs(page).count()).toBe(0);
    const seen = await labels(page);
    note('names at default zoom', seen.length);
    expect(seen.length).toBeGreaterThan(3);
    expect(seen.length).toBeLessThanOrEqual(isMobile(page) ? 14 : 28);
    expect(overlaps(seen)).toEqual([]);
    expect(seen.filter((l) => HEBREW.test(l.text))).toEqual([]);
    expect(await page.getByTestId('map-mark').count()).toBeGreaterThan(40);
    await expect(page.getByTestId('famous-chip')).toHaveCount(5);
    await expect(page.locator('[data-testid=detail-drawer], [data-testid=mobile-sheet]')).toHaveCount(0);
    expect((await textFaults(page, '.atlas', 11)).faults).toEqual([]);
    if (isMobile(page)) expect(await smallTargets(page)).toEqual([]);
    expect(await overflow(page)).toBeLessThanOrEqual(1);
    expect(overlaps(await controls(page)), 'controls clear of each other').toEqual([]);
    await shot(page, 'atlas-default');
  });

  test('over Europe: more names, still none overlapping', async ({ page }) => {
    await open(page, '/?view=atlas');
    const before = await page.getByTestId('map-mark').count();
    await zoomToEurope(page);
    const seen = await labels(page);
    const { zoomTier, labelBudget } = await map(page).evaluate((e) => ({ ...e.dataset }));
    note('names over Europe', `${seen.length} of ${labelBudget}, tier ${zoomTier}`);
    expect(Number(zoomTier)).toBeGreaterThanOrEqual(2);
    expect(overlaps(seen)).toEqual([]);
    expect(seen.length).toBeGreaterThan(5);
    expect(seen.length).toBeLessThanOrEqual(Number(labelBudget));
    expect(await page.getByTestId('map-mark').count()).toBeGreaterThan(Math.min(before, 60));
    const orphans = await page.getByTestId('map-label').evaluateAll((els) => els.map((e) => e.getAttribute('data-entity')!).filter((id) => !document.querySelector(`[data-testid=map-mark][data-entity="${CSS.escape(id)}"]`)));
    expect(orphans, 'every name has its dot').toEqual([]);
    await shot(page, 'europe-labels');
  });

  test('Hebrew replaces English, and English comes back', async ({ page }) => {
    await open(page, '/?view=atlas');
    const english = (await labels(page)).map((l) => l.text);
    await page.locator('[data-testid=lang-toggle] [data-lang=he]').click();
    await expect(page).toHaveURL('/?view=atlas&lang=he');
    await expect.poll(async () => (await labels(page)).every((l) => HEBREW.test(l.text) && !/[a-z]/i.test(l.text))).toBe(true);
    await settle(page);
    expect(overlaps(await labels(page))).toEqual([]);
    await page.locator('[data-testid=lang-toggle] [data-lang=en]').click();
    await expect.poll(async () => (await labels(page)).map((l) => l.text)).toEqual(english);
  });

  test('a scholar: Hebrew stands alone, and a missing name falls back', async ({ page }) => {
    await open(page, '/?view=atlas&sel=scholar:rashi&lang=he');
    const title = page.locator('[data-testid=detail-drawer] h2, [data-testid=mobile-sheet] h2');
    await expect(title).toHaveText('רש״י');
    await settle(page);
    const seen = await labels(page);
    expect(seen.some((l) => l.text === 'רש״י')).toBe(true);
    expect(seen.some((l) => l.text.includes('Rashi'))).toBe(false);
    expect(overlaps(seen)).toEqual([]);
    await shot(page, 'hebrew-rashi');
    const id = await page.evaluate(async () => ((await (await fetch('/data/scholars.json')).json()) as { id: string; he: string }[]).find((s) => !s.he)!.id);
    await open(page, `/?view=atlas&sel=scholar:${id}&lang=he`);
    await expect(title).toHaveAttribute('data-lang-fallback', 'true');
    await expect(title).not.toHaveText(HEBREW);
  });

  for (const [sel, n] of [['scholar:rashi', 7], ['scholar:rambam', 3], ['scholar:vilna-gaon', 7], ['scholar:baal-shem-tov', 10], ['scholar:rav-kook', 11], ['center:vilna', 4], ['work:mishneh-torah', 31]] as const)
    test(`${sel} lights its ${n} lines`, async ({ page }) => {
      await open(page, `/?view=atlas&sel=${sel}`);
      await expect(page.locator('[data-testid=map-arc][data-active=true]')).toHaveCount(n);
      await settle(page);
      expect(Math.min(...(await opacities(page, true)))).toBeGreaterThan(0.3);
      expect(overlaps(await labels(page))).toEqual([]);
    });

  test('choosing one city dims the lines to all others', async ({ page }) => {
    await open(page, '/?view=atlas&sel=work:mishneh-torah');
    await settle(page);
    const at = (await page.locator('[data-testid=map-mark][data-entity="city:32.965,35.496"]').boundingBox())!;
    if (isMobile(page)) await page.touchscreen.tap(at.x + at.width / 2, at.y + at.height / 2);
    else await page.mouse.click(at.x + at.width / 2, at.y + at.height / 2);
    await expect(page.locator('[data-testid=map-arc][data-active=true]')).toHaveCount(1);
    await expect.poll(async () => Math.max(...(await opacities(page, false)))).toBeLessThanOrEqual(0.25);
  });

  test('eras: 4, 4, 4, 14, 19 and 10 migrations', async ({ page }) => {
    await open(page, '/?view=atlas');
    await page.getByTestId('lens-migrations').click();
    await expect(page).toHaveURL('/?view=atlas&lens=migrations&era=Tannaim');
    for (const [era, n] of [['Tannaim', 4], ['Amoraim', 4], ['Geonim', 4], ['Rishonim', 14], ['Acharonim', 19], ['Modern', 10]] as const) {
      if (era !== 'Tannaim') await page.locator(`[data-testid=era-chip][data-era=${era}]`).click();
      await expect(arcs(page), era).toHaveCount(n);
      await settle(page);
      expect(overlaps(await labels(page)), era).toEqual([]);
    }
    await page.getByRole('button', { name: 'All eras' }).click();
    await expect(arcs(page)).toHaveCount(0);
  });

  test('a year: the slider filters the map and is kept in the address', async ({ page }) => {
    await open(page, '/?view=atlas');
    const all = await page.getByTestId('map-mark').count();
    await page.getByRole('button', { name: 'Pick a year' }).click();
    const slider = page.getByRole('slider', { name: 'Year' });
    await expect(slider).toHaveAttribute('min', '-100');
    await slider.focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await expect(page).toHaveURL('/?view=atlas&year=1102');
    await expect(page.getByTestId('timeline-bar').locator('output')).toHaveText('1102 CE');
    await expect.poll(() => page.getByTestId('map-mark').count()).toBeLessThan(all);
    expect(await arcs(page).count()).toBe(0);
    await page.getByRole('button', { name: 'All eras' }).click();
    await expect(page).toHaveURL('/?view=atlas');
  });

  test('pointing at the map draws nothing anew', async ({ page }) => {
    test.skip(isMobile(page), 'needs a mouse');
    await open(page, '/?view=atlas&lens=migrations&era=Acharonim');
    await settle(page);
    const builds = await map(page).getAttribute('data-scene-builds');
    const { width, height } = page.viewportSize()!;
    let tips = 0;
    for (let i = 0; i < 50; i++) {
      await page.mouse.move(width * (0.2 + 0.012 * i), height * (0.35 + 0.2 * Math.sin(i / 4)));
      tips += Number(await page.locator('.tip').isVisible());
    }
    note('moves that found something', tips);
    expect(await map(page).getAttribute('data-scene-builds')).toBe(builds);
    const vilna = (await page.locator('[data-entity="center:vilna"][data-testid=map-mark]').boundingBox())!;
    await page.mouse.move(vilna.x + vilna.width / 2, vilna.y + vilna.height / 2);
    await expect(page.locator('.tip')).toHaveText(/^Vilna · \d+ scholars$/);
  });

  test('comes to rest within a second', async ({ page }) => {
    await page.goto('/?view=atlas&sel=scholar:rashi');
    await page.locator('[data-testid=app][data-ready=true]').waitFor();
    await expect(map(page)).toHaveAttribute('data-camera', 'idle', { timeout: 1000 });
    if (test.info().project.name === 'reduced-motion') {
      await page.getByTestId('drawer-close').click();
      const long = await page.evaluate(() => document.getAnimations().filter((a) => Number(a.effect?.getComputedTiming().duration) > 1).length);
      expect(long).toBe(0);
    }
  });
});
