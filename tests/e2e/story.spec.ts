import { STORY_ARCS, STORY_ARCS_REDUCED } from '../../src/map/budgets';
import { expect, idle, isMobile, note, open, overflow, settle, shot, smallTargets, stopwatch, test, textFaults } from './fixtures';
import type { Page } from '@playwright/test';

const COPY = [
  ['Mapping the Mesorah', 'Mapping the Mesorah traces 2,000 years of Jewish Torah scholarship across cities, migrations, and teacher-student chains (mesorah). Scroll the story, or jump straight into the interactive map.'],
  ['Built from primary sources', 'We pulled records from Sefaria, Wikidata, and Wikipedia to place 6,156 scholars across 1,621 cities, 79 major centers of learning, and 15 regions.'],
  ['Fifty-five migrations of learning', 'Follow 55 historical migrations as Jewish scholarship moved from Jerusalem and Yavneh to Babylonia, Spain, the Rhineland, Eastern Europe, Israel, and America.'],
  ['Teachers, students, and texts', 'Trace 1,127 teacher-student links connecting 1,018 scholars, alongside 1,619 works and 5,269 commentaries built around 508 foundational texts.'],
  ['Step into the map', 'Filter by era, region, scholar, or text to see how the chain held together.'],
];
const REVEALED = [0, 10, 26, 45, 55];
/** In use: the story gone, the map unlocked and unobstructed, and the camera arrived. */
const ATLAS_LIVE = `(() => {
  const map = document.querySelector('[data-testid=atlas-interactive]');
  const hit = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
  return location.search.startsWith('?view=atlas') && !document.querySelector('[data-testid=story-container]') && getComputedStyle(map).pointerEvents !== 'none' && map.contains(hit) && map.dataset.camera === 'idle';
})()`;

/** Scrolls to a point (0 to 1) of a beat's progress, as the app measures it. */
const toBeat = (page: Page, n: number, progress: number) =>
  page.evaluate(
    ([n, p]) => {
      const s = document.querySelector<HTMLElement>(`[data-beat="${n}"]`)!;
      const top = 0.7 * innerHeight - p * (s.offsetHeight + 0.4 * innerHeight);
      window.scrollTo(0, Math.max(0, s.offsetTop - top));
    },
    [n, progress],
  );
const map = (page: Page) => page.getByTestId('atlas-interactive');

test.describe('Gate 1: story', () => {
  test('beats: active, legible, unclipped, exact copy', async ({ page }) => {
    await open(page, '/');
    const seen: string[] = [];
    for (const [i, [headline, copy]] of COPY.entries()) {
      await toBeat(page, i + 1, i ? 0.6 : 0);
      const beat = page.getByTestId(`story-beat-${i + 1}`);
      await expect(beat).toHaveAttribute('data-active', 'true');
      await expect(page.locator('[data-testid^=story-beat][data-active=true]')).toHaveCount(1);
      await idle(page);
      await page.waitForTimeout(100);
      await settle(page);
      await expect(beat.locator('h1, h2')).toHaveText(headline);
      expect(await beat.locator('p').innerText()).toBe(copy);
      for (const stat of await beat.getByTestId('story-stat').allInnerTexts()) expect(stat).toMatch(/^\d{1,3}(,\d{3})*$/);

      const box = (await beat.boundingBox())!;
      const { width, height } = page.viewportSize()!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      expect(box.y + box.height).toBeLessThanOrEqual(height);
      const skip = (await page.getByTestId('story-skip').boundingBox())!;
      const apart = box.x + box.width <= skip.x || skip.x + skip.width <= box.x || box.y + box.height <= skip.y || skip.y + skip.height <= box.y;
      expect(apart, 'text clear of Skip').toBe(true);
      if (isMobile(page)) {
        const m = (await map(page).boundingBox())!;
        expect(box.y, 'text below the map').toBeGreaterThanOrEqual(m.y + m.height);
        expect(await smallTargets(page)).toEqual([]);
      }
      expect((await textFaults(page, `[data-testid=story-beat-${i + 1}]`)).faults).toEqual([]);
      expect(await overflow(page)).toBeLessThanOrEqual(1);
      seen.push(await page.locator('[data-testid=atlas-svg] > g').first().getAttribute('transform') as string);
      await shot(page, `beat-${i + 1}`);
    }
    expect(new Set(seen).size, 'a camera for every beat').toBe(5);
  });

  test('migrations: 0, 10, 26, 45, 55, never too many at once, and back again', async ({ page, contextOptions }) => {
    await open(page, '/');
    const limit = contextOptions.reducedMotion === 'reduce' ? STORY_ARCS_REDUCED : STORY_ARCS;
    let most = 0;
    for (let i = 0; i < 5; i++) {
      for (const p of [0.3, 0.6, 0.88]) {
        if (i === 0 && p > 0.6) continue;
        await toBeat(page, i + 1, p);
        await expect(page.getByTestId(`story-beat-${i + 1}`)).toHaveAttribute('data-active', 'true');
        await idle(page);
        const arcs = await page.getByTestId('map-arc').count();
        most = Math.max(most, arcs);
        expect(arcs).toBeLessThanOrEqual(limit);
      }
      await expect(map(page)).toHaveAttribute('data-revealed', String(REVEALED[i]));
    }
    note('most lines at once', most);
    expect(most).toBeGreaterThan(0);
    for (let i = 3; i >= 0; i--) {
      await toBeat(page, i + 1, i ? 0.88 : 0.3);
      await expect(map(page)).toHaveAttribute('data-revealed', String(REVEALED[i]));
    }
  });

  test('Skip enters the atlas within 800ms, on the same map', async ({ page }) => {
    await open(page, '/');
    const instance = await map(page).getAttribute('data-instance');
    expect(await map(page).evaluate((e) => getComputedStyle(e).pointerEvents)).toBe('none');
    const watch = await stopwatch(page, 'click', ATLAS_LIVE);
    await page.getByTestId('story-skip').click();
    const ms = await watch.took();
    note('skip to atlas, ms', Math.round(ms));
    expect(ms).toBeLessThanOrEqual(800);
    await expect(page).toHaveURL(/\/\?view=atlas$/);
    expect(await map(page).getAttribute('data-instance')).toBe(instance);
    await expect(page.getByTestId('story-container')).toHaveCount(0);
  });

  test('scrolling past the last beat enters the atlas within 800ms; Back returns to it', async ({ page }) => {
    await open(page, '/');
    await toBeat(page, 5, 0.6);
    await expect(page.getByTestId('story-beat-5')).toHaveAttribute('data-active', 'true');
    await idle(page);
    const watch = await stopwatch(page, 'scroll', ATLAS_LIVE);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const ms = await watch.took();
    note('scroll to atlas, ms', Math.round(ms));
    expect(ms).toBeLessThanOrEqual(800);
    await page.goBack();
    await expect(page.getByTestId('story-beat-5')).toHaveAttribute('data-active', 'true');
    await expect(page).toHaveURL(/\/$/);
  });

  test('a figure or the button enters the atlas; Story leads back', async ({ page }) => {
    await open(page, '/');
    await toBeat(page, 5, 0.6);
    await page.locator('[data-testid=story-beat-5][data-active=true] [data-scholar-id=rambam]').click();
    await expect(page).toHaveURL('/?view=atlas&sel=scholar:rambam');
    await page.getByTestId('open-story').click();
    await expect(page.getByTestId('story-beat-1')).toHaveAttribute('data-active', 'true');
    await expect(page).toHaveURL('/');
    await toBeat(page, 5, 0.6);
    await page.locator('[data-testid=story-beat-5][data-active=true]').getByTestId('story-cta').click();
    await expect(page).toHaveURL('/?view=atlas');
  });

  test('legacy links redirect, bad ones explain, and /atlas is a 404', async ({ page, request }) => {
    for (const [hash, url] of [['#scholars/rashi', '/?view=atlas&sel=scholar:rashi'], ['#centers/vilna', '/?view=atlas&sel=center:vilna'], ['#commentaries/mishneh-torah', '/?view=atlas&sel=work:mishneh-torah'], ['#scholars', '/?view=atlas']]) {
      await page.goto('about:blank');
      await open(page, `/${hash}`);
      await expect(page).toHaveURL(url);
    }
    await page.goto('about:blank');
    await open(page, '/?view=atlas&sel=scholar:nobody');
    await expect(page.getByTestId('route-notice')).toHaveText("That entry isn't in the atlas.");
    await expect(page).toHaveURL('/?view=atlas');
    expect((await request.get('/atlas')).status()).toBe(404);
    expect((await request.get('/')).status()).toBe(200);
  });
});
