# Editorial redesign: report

Branch `redesign/editorial-atlas`, committed locally. Nothing was pushed or deployed, and `public/data` is untouched.

## Result

`npm run qa:atlas` (typecheck, build, then all checks against a static server with real 404s) passes: **161 of 161 tests, 102 seconds**. Eight more are marked "not applicable" by design, for example the drag test on desktop.

| Project | Gate 1: story | Gate 2: map | Gate 3: drawer and search |
|---|---|---|---|
| desktop 1440×900 | 6/6 | 22/22 | 9/9 |
| laptop 1280×800 | 6/6 | 22/22 | 9/9 |
| mobile 390×844, touch | 6/6 | 22/22 | 9/9 |
| reduced-motion 1440×900 | 6/6 | 22/22 | 9/9 |
| unit (data, scenes, URL and state) | 13/13 | | |

The global gates (console errors, page errors, failed requests, HTTP errors, pathname always `/`) are enforced in every browser test.

Slowest measurement in any project:

| Measure | Limit | Worst |
|---|---|---|
| Skip to a usable atlas | 800 ms | 569 ms |
| Scrolling past beat 5 to a usable atlas | 800 ms | 689 ms |
| Starting figure to open drawer | 500 ms | 124 ms |
| Search, English and Hebrew | 300 ms | 162 ms |
| Names on the map by default | 28 desktop, 14 mobile | 24 and 6 |
| Drawer text contrast | 4.5:1 | 8.4:1 |
| Mobile sheet, full and peek | 85% and 45% | 84% and 15% |

## What was built

- **One map for both acts.** It is never remounted. What to show (`map/scene.ts`) is separate from where to draw it (`map/layout.ts`), and pointing at things causes no React render or scene build.
- **Story (`/`).** Five beats with the locked copy, native scrolling, and migrations told as 0, 10, 26, 45, 55, with at most 8 lines at once (19 under reduced motion).
- **Atlas (`/?view=atlas`).** The mode tabs are gone. The selection decides what is drawn: lineage, migrations or commentaries. One search, six eras, a year slider, a right-hand drawer, and a three-stop sheet on phones.
- **Addresses.** Query string only, following section 3 of the blueprint, with legacy hash links redirected.
- **Data fixes in the loader.** Places are matched by center ID, which restores the 14 broken city links. The year range starts at 100 BCE.

## Polish pass (CE-12)

- **Names on the map carry no counts.** "Mainz 26" is now "Mainz". This covers centers, smaller cities and the cities of a book's commentaries. Counts remain in the tooltips and the drawer.
- **Selecting a center frames all its migrations**, including the three that cross the Atlantic (Berlin to Boston, Warsaw to New York, Kovno to Lakewood). The whole curve is fitted, not just its ends, with 48px of air inside the area left open by the drawer, sheet and controls. Zoom stays between 0.1 and 3.
- **The era strip on phones fades at its right edge** (32px, `#F7F4EE` to transparent) until it is scrolled to the end. The fade does not take taps.
- **Drawer titles keep to one language.** The Hebrew name beside the English title is gone. Hebrew mode shows Hebrew, or English marked `data-lang-fallback="true"` where no Hebrew is on record.
- **New checks** cover all four. The new browser checks were also run against the previous source on desktop and mobile, where all of them failed as they should.

## Bugs found and fixed on the way

- The search bar covered the "Story" link at 1280px with the drawer open.
- Browser Back did not return to the story beat the reader had left.
- Choosing a search result by keyboard lost focus.
- Holding a sheet drag still, then letting go, was treated as a flick and closed it.
- In crowded views the dot budget dropped famous scholars and left their names pointing at nothing.
- The year slider could save the previous year after a key press.
- Every page load spent about 350 ms drawing a detailed coastline that most views never show. It is now drawn only when needed, in small steps.

Two timing checks first passed without measuring anything (search, and scrolling into the atlas). Both were corrected before the results above.

## Choices to review

1. **Muted ink `#7C776E`** falls just under 4.5:1 on the drawer color, so text uses the secondary ink instead.
2. **Numbers in the story copy** are in IBM Plex Sans, not Mono, whose wide commas left gaps inside sentences. Dates and counts in the drawer use Mono.
3. **Leader lines** join a name to its dot where there is no room beside it.
4. **Well-known centers get priority for names** (the 16 that already had written headlines), so Vilna and Troyes are labeled ahead of larger but less central cities.

## Known limits

- **One timing gate is unstable.** "Scrolling past the last beat enters the atlas within 800ms" failed once under reduced motion (1204 ms) during the polish pass, then passed in the final run. Repeated 16 times side by side, the source before and after the pass each missed the limit twice, over the same range (about 240 to 940 ms), so the pass did not cause it. The limit is unchanged and the cause was not looked into.
- Tested in desktop Chrome only, with phone emulation. Not tested in Safari or Firefox, or on a real phone.
- Migration captions exist only in English, so Hebrew mode shows just the year. Biographies and interface text also stay in English, as specified.
- The default view frames Europe and the Middle East. American centers are reached by dragging, searching or selecting.
- The reduced-motion screenshots were checked by the tests but not individually by eye. After the polish pass, the desktop and mobile screenshots it affects were looked at again.
- With two or three generations shown, scholars with many students in one city (Rav Kook, for example) make a dense cluster until enlarged.
- The blueprint's linter and CI were not added: the build spec allows Playwright as the only new development dependency. Its unit checks run inside Playwright.

## Files

- Screenshots: `qa-artifacts/{desktop,laptop,mobile,reduced-motion}/`: `beat-1` to `beat-5`, `atlas-default`, `europe-labels`, `drawer-scholar` (`mobile-sheet` on phones), `drawer-center`, `drawer-work`, `hebrew-rashi`, `search`, `center-ocean`, plus `sheet-half`, `sheet-full` and `sheet-peek` on mobile
- Results by project and gate: `qa-artifacts/report.json`
- `qa-artifacts/` is ignored by git and rebuilt by every run.
