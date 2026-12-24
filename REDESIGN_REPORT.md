# Editorial redesign: report

Branch `redesign/editorial-atlas`, committed locally. Nothing was pushed or deployed, and `public/data` is untouched.

## Result

`npm run qa:atlas` (typecheck, build, then all checks against a static server with real 404s) passes: **130 of 130 tests, 86 seconds**. Five more are marked "not applicable" by design, for example the drag test on desktop.

| Project | Gate 1: story | Gate 2: map | Gate 3: drawer and search |
|---|---|---|---|
| desktop 1440×900 | 6/6 | 16/16 | 8/8 |
| laptop 1280×800 | 6/6 | 16/16 | 8/8 |
| mobile 390×844, touch | 6/6 | 15/15 | 8/8 |
| reduced-motion 1440×900 | 6/6 | 16/16 | 8/8 |
| unit (data, scenes, URL and state) | 11/11 | | |

The global gates (console errors, page errors, failed requests, HTTP errors, pathname always `/`) are enforced in every browser test.

Slowest measurement in any project:

| Measure | Limit | Worst |
|---|---|---|
| Skip to a usable atlas | 800 ms | 621 ms |
| Scrolling past beat 5 to a usable atlas | 800 ms | 686 ms |
| Starting figure to open drawer | 500 ms | 112 ms |
| Search, English and Hebrew | 300 ms | 141 ms |
| Names on the map by default | 28 desktop, 14 mobile | 24 and 6 |
| Drawer text contrast | 4.5:1 | 8.4:1 |
| Mobile sheet, full and peek | 85% and 45% | 84% and 15% |

## What was built

- **One map for both acts.** It is never remounted. What to show (`map/scene.ts`) is separate from where to draw it (`map/layout.ts`), and pointing at things causes no React render or scene build.
- **Story (`/`).** Five beats with the locked copy, native scrolling, and migrations told as 0, 10, 26, 45, 55, with at most 8 lines at once (19 under reduced motion).
- **Atlas (`/?view=atlas`).** The mode tabs are gone. The selection decides what is drawn: lineage, migrations or commentaries. One search, six eras, a year slider, a right-hand drawer, and a three-stop sheet on phones.
- **Addresses.** Query string only, following section 3 of the blueprint, with legacy hash links redirected.
- **Data fixes in the loader.** Places are matched by center ID, which restores the 14 broken city links. The year range starts at 100 BCE.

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

1. **Hebrew in the English drawer title.** The design spec asks for an 18px Hebrew name beside the English one; the blueprint asks for no Hebrew in English mode. I followed the design spec. Hebrew mode shows Hebrew alone.
2. **Muted ink `#7C776E`** falls just under 4.5:1 on the drawer color, so text uses the secondary ink instead.
3. **Numbers in the story copy** are in IBM Plex Sans, not Mono, whose wide commas left gaps inside sentences. Dates and counts in the drawer use Mono.
4. **Leader lines** join a name to its dot where there is no room beside it.
5. **Well-known centers get priority for names** (the 16 that already had written headlines), so Vilna and Troyes are labeled ahead of larger but less central cities.

## Known limits

- Tested in desktop Chrome only, with phone emulation. Not tested in Safari or Firefox, or on a real phone.
- Migration captions exist only in English, so Hebrew mode shows just the year. Biographies and interface text also stay in English, as specified.
- The default view frames Europe and the Middle East. American centers are reached by dragging, searching or selecting.
- Selecting a center does not zoom out to fit migrations across an ocean, so a line such as New York to Warsaw can run off screen.
- The reduced-motion screenshots were checked by the tests but not individually by eye. Screenshots from the very last run were not reopened; only the year slider's code changed after the last look.
- With two or three generations shown, scholars with many students in one city (Rav Kook, for example) make a dense cluster until enlarged.
- The blueprint's linter and CI were not added: the build spec allows Playwright as the only new development dependency. Its unit checks run inside Playwright.

## Files

- Screenshots: `qa-artifacts/{desktop,laptop,mobile,reduced-motion}/`: `beat-1` to `beat-5`, `atlas-default`, `europe-labels`, `drawer-scholar` (`mobile-sheet` on phones), `drawer-center`, `drawer-work`, `hebrew-rashi`, `search`, plus `sheet-half`, `sheet-full` and `sheet-peek` on mobile
- Results by project and gate: `qa-artifacts/report.json`
- `qa-artifacts/` is ignored by git and rebuilt by every run.
