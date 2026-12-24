import { expect, test as base, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';

/** Every test fails on any console error, page error, failed request or HTTP error. */
export const test = base.extend<{ faults: string[] }>({
  faults: [
    async ({ page }, use) => {
      const faults: string[] = [];
      page.on('console', (m) => m.type() === 'error' && faults.push(`console: ${m.text()}`));
      page.on('pageerror', (e) => faults.push(`page: ${e.message}`));
      page.on('requestfailed', (r) => faults.push(`failed: ${r.url()} ${r.failure()?.errorText}`));
      page.on('response', (r) => r.status() >= 400 && faults.push(`${r.status()}: ${r.url()}`));
      await use(faults);
      expect(faults, 'console, page and network faults').toEqual([]);
      if (page.url().startsWith('http')) expect(new URL(page.url()).pathname, 'pathname').toBe('/');
    },
    { auto: true },
  ],
});
export { expect };

export const isMobile = (page: Page) => page.viewportSize()!.width < 768;
export const drawerId = (page: Page) => (isMobile(page) ? 'mobile-sheet' : 'detail-drawer');
export const HEBREW = /[\u0590-\u05FF]/;

export async function open(page: Page, url: string) {
  await page.goto(url);
  await page.locator('[data-testid=app][data-ready=true]').waitFor();
  await idle(page);
}
/** The camera has arrived, and a frame has been drawn since. */
export async function idle(page: Page) {
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await page.locator('[data-testid=atlas-interactive][data-camera=idle]').waitFor();
}
/** Entrance animations are over, so that geometry can be measured. */
export const settle = (page: Page) =>
  page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))));

export async function shot(page: Page, name: string) {
  const dir = `qa-artifacts/${test.info().project.name}`;
  mkdirSync(dir, { recursive: true });
  await settle(page);
  await page.screenshot({ path: `${dir}/${name}.png` });
}
export const note = (type: string, description: string | number) => test.info().annotations.push({ type, description: String(description) });

/**
 * Times, inside the page, from the first event of a kind to the first frame in which
 * `done` holds. Call it, act with real input, then await `took`.
 */
export async function stopwatch(page: Page, event: string, done: string) {
  await page.evaluate(
    ([event, done]) => {
      const holds = new Function(`return (${done})`) as () => boolean;
      (window as unknown as { __took: Promise<number> }).__took = new Promise((resolve) =>
        window.addEventListener(
          event,
          () => {
            const start = performance.now();
            const look = () => (holds() ? resolve(performance.now() - start) : requestAnimationFrame(look));
            look();
          },
          { capture: true, once: true },
        ),
      );
    },
    [event, done],
  );
  return { took: () => page.evaluate(() => (window as unknown as { __took: Promise<number> }).__took) };
}

export interface Rect { x: number; y: number; w: number; h: number; text: string }
export const labels = (page: Page): Promise<Rect[]> =>
  page.getByTestId('map-label').evaluateAll((els) =>
    els
      .filter((e) => getComputedStyle(e).opacity !== '0')
      .map((e) => {
        const b = e.getBoundingClientRect();
        return { x: b.x, y: b.y, w: b.width, h: b.height, text: e.textContent ?? '' };
      })
      .filter((b) => b.x + b.w > 0 && b.y + b.h > 0 && b.x < innerWidth && b.y < innerHeight),
  );
/** Pairs that overlap by more than 2px both ways. */
export function overlaps(rects: Rect[]): string[] {
  const out: string[] = [];
  rects.forEach((a, i) =>
    rects.slice(i + 1).forEach((b) => {
      const dx = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
      const dy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
      if (dx > 2 && dy > 2) out.push(`${a.text} × ${b.text}`);
    }),
  );
  return out;
}
/** Controls lying over the map, for the overlap check. */
export const controls = (page: Page): Promise<Rect[]> =>
  page.locator('.brand, .intro, .search, [data-testid=lang-toggle], [data-testid=timeline-bar], .zoom, .atlas > .figures .chip, .notice, [data-testid=detail-drawer], [data-testid=mobile-sheet]').evaluateAll((els) =>
    els.map((e) => {
      const b = e.getBoundingClientRect();
      return { x: b.x, y: b.y, w: b.width, h: b.height, text: e.className };
    }),
  );
export const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

/** Text in `root` that is too small, too faint or cut off. */
export const textFaults = (page: Page, root: string, minSize = 14) =>
  page.locator(root).evaluate((el, minSize) => {
    const parse = (c: string) => (c.match(/[\d.]+/g) ?? []).map(Number);
    const lum = ([r, g, b]: number[]) => {
      const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const faults: string[] = [];
    let least = 21;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const text = walker.currentNode.textContent!.trim();
      const p = walker.currentNode.parentElement!;
      const style = getComputedStyle(p);
      if (!text || style.visibility === 'hidden' || !p.getClientRects().length) continue;
      let bg = [247, 244, 238];
      for (let n: Element | null = p; n; n = n.parentElement) {
        const c = parse(getComputedStyle(n).backgroundColor);
        if (c.length === 3 || c[3] > 0.9) {
          bg = c;
          break;
        }
      }
      const [a, b] = [lum(parse(style.color)), lum(bg)].sort((x, y) => y - x);
      const ratio = (a + 0.05) / (b + 0.05);
      // Disabled controls are exempt, as in WCAG.
      if (!p.closest(':disabled')) {
        least = Math.min(least, ratio);
        if (ratio < 4.5) faults.push(`contrast ${ratio.toFixed(2)}: ${text}`);
      }
      // Kickers, section headings and chart ticks are set at 11px by the design.
      if (parseFloat(style.fontSize) < minSize && !p.closest('.kicker, h3, .centuries, .num')) faults.push(`${style.fontSize}: ${text}`);
      if (['hidden', 'clip'].includes(style.overflowX) && p.scrollWidth > p.clientWidth + 1) faults.push(`clipped: ${text}`);
    }
    return { faults, least };
  }, minSize);

/** Visible controls smaller than 40 by 40 pixels. */
export const smallTargets = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('button, a[href], input, [role=option]')].flatMap((e) => {
      const b = e.getBoundingClientRect();
      const s = getComputedStyle(e);
      const seen = b.width > 0 && b.bottom > 0 && b.top < innerHeight && b.right > 0 && b.left < innerWidth;
      if (!seen || s.visibility === 'hidden' || s.pointerEvents === 'none' || e.closest('[inert]')) return [];
      return b.width < 39.5 || b.height < 39.5 ? [`${e.textContent?.trim() || e.getAttribute('aria-label')}: ${b.width.toFixed(0)}×${b.height.toFixed(0)}`] : [];
    }),
  );
