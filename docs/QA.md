# QA record

This file records only checks that were actually run, on 9 December 2026, on Windows 11 with Node 20.19.6. The database was **MariaDB 10.4 from XAMPP**, not MySQL 8.4. The Docker MySQL 8.4 service is provided but was not used. Nothing was deployed. The R1–R10 view of the same evidence is in [UPGRADE_CHECKLIST.md](UPGRADE_CHECKLIST.md).

## Update 3 run (12 December 2026)

Motion, polish and redesign (the checklist is [UPDATE_3_CHECKLIST.md](UPDATE_3_CHECKLIST.md)). Same machine and database (MariaDB 10.4, XAMPP), against the running dev servers (web on localhost:5173). Migration `007_dish_poster_keys.sql` was applied to the local database.

| Check | Result |
|---|---|
| Typecheck | Pass (API and web) |
| API integration tests | **77 / 77 pass**. The sign-up test now also checks that a taken nickname or email names its field (`fields.nickname`, `fields.email`), so the two-step form can return to the step that holds it |
| Web unit tests | **37 / 37 pass** (6 files; new: `format.test.ts` for UTC dates from the API, Taipei dates and "2 weeks ago" wording, `password.test.ts` for the strength guide, plus `apiCache` and page-transition tests from earlier in the update) |
| Production build | Pass. The detail, plan and account pages now load on demand like Price Comparison, which keeps the first download at **599 kB (194 kB gzip)**, under the 600 kB warning (it had grown to 699 kB / 221 kB gzip) |
| Playwright, desktop + mobile | First full run: **111 pass, 7 fail, 10 skipped**. The failures were 4 real problems, all fixed: (1) typing in Food's search and then picking a market could lose the market, because the router now lands a click's address a moment later and the search's 300 ms timer built on the old address (`useExploreState` now builds on the filters last asked for); (2) a segmented control's radio button was a 1 px box under its label text, so a click could land on the text (each radio now covers its whole option, for touch screens too); (3) the dish page's stall cards say "Stall details for …" instead of "Details for …" (test updated); (4) the phone Top 10 button measured 43.99997 px while still easing in (the test now rounds). Final run, after the fixes and the page-splitting: **118 pass, 0 fail, 10 skipped** (110 in one run, then the 8 runs of the 4 journeys that register or sign in on their own). The 10 skipped are the desktop-only or phone-only checks on the other device, as before |
| Browser checks (in-app browser) | Sign in and Create account at 1280 and 375 px, light and dark: one ticket for both (the same element stays when switching, Back included), focus stays on the switch, the two steps (empty fields and a too-short nickname are caught on step 1; a taken nickname sent from step 2 brings back step 1 with the field focused and the message shown once), password strength, Back keeps every value, and the "✓ Welcome back, …" stamp before the next page (with the local test User account, on a separate `[::1]` address so the open owner session was untouched). Item reviews, the stall page, Account passport, the cart flight and plan totals were checked earlier in the update. No console errors on fresh loads |

Note: Playwright 1.65.2 wants its own browser build, which is not installed on this machine; the runs used the installed Chrome (`E2E_CHANNEL=chrome`, already supported by `playwright.config.ts`). The four journeys that register or sign in were run separately so the sign-in limit (20 per 15 minutes) was not hit.

### Master prompt: images and menu items (13 December 2026)

The full report, with the table of every flagged listing, is [MASTER_PROMPT_REPORT.md](MASTER_PROMPT_REPORT.md). Migration `009_red_fried_rice_poster.sql` was applied with `npm run db:migrate`, and the new stall photo mappings were loaded with `npm run db:seed-demo`.

| Check | Result |
|---|---|
| Listing audit (`npm run media:listings -- --http http://localhost:5173`) | Before: 98 listings, **23 placeholders**, 0 broken, 0 duplicates. Now: **6 placeholders**, 0 broken, 0 duplicates ([LISTING_PHOTO_AUDIT.md](LISTING_PHOTO_AUDIT.md)). 5 stalls got their dish's own photo, and 12 new photos were downloaded with the user's OK in two rounds (3 from Commons, then 7 from Commons and 2 from Flickr, 6 of them trimmed to cut out a shop name or other food); 6 listings (Brown Sugar Pearl Milk 4, Passion Fruit Green Tea 1, Winter Melon Tea 1) have no photo that passed the checks |
| Media audit | 360 files and requests checked, 0 problems (324 before the second round) |
| Trimming two older photos (after your OK) | Papaya milk (Fengjia Snow Ice) and fried chicken cutlet (Wenhua Crispy Co.) had a shop's sign behind the food. Downloaded again with `fetch.py --only=papaya-milk,fried-chicken-cutlet-pingxi` (562 KB, both JPEGs), trims previewed and zoomed at the edges (two small adjustments for a corner of a paper sign), rebuilt. Listing audit, media audit (0 problems), page-by-page check (92 photos, 6 stall signs, no errors) and all four Playwright groups (124 pass, 10 skipped, 0 fail) run again |
| Photo download, second round (`python -I tools/dish-photos/fetch.py <empty folder>`) | 9 files, 3.53 MB, all valid JPEGs; both Flickr pages still linked CC BY 2.0 and no other licence. Each trim previewed by eye and zoomed at its edges; two were tightened (a faint stripe of a shop's bag print, a white sliver of a soup saucer) before `build.mjs`. `db:seed-demo`: 90 of 96 items on sale have a photo (85 before) |
| Typecheck | Pass (API and web) |
| API integration tests | **82 / 82 pass** (the stall photo test now checks `ref_own`) |
| Web unit tests | **70 / 70 pass** (new `posters.test.ts`, 33 tests) |
| Production build | Pass, main file 595.72 kB |
| Playwright (compare, redesign, round 2) | **95 pass, 9 skipped, 0 fail** (run again after each round of new photos: same result) (3 new tests for the cartoon hero and the summary; 2 tests updated: the summary no longer shows a photo, and stall cards follow `ref_own`) |
| Playwright journeys | **29 pass, 1 skipped, 0 fail** (again after the second round; the credit test now also accepts "via Flickr") |
| Page-by-page check (scratch Playwright script, Chrome) | 32 dish pages × (1280 px, phone) × (dark, light), plus Home and Food: every hero shows one cartoon that loads and no photo, badge, sticker or credit; 92 stall photos all load and 6 cards show the stall sign (83 and 15 before the second round); a Flickr photo's item page shows "via Flickr" with its Source link; no photo twice on a page; no failed image request; no console errors |
| Fried rice drawing | Dish page, Food card, Price Comparison box and summary, stall menu and plan budget list all use `red-fried-rice`; the other 52 drawings regenerate byte-for-byte the same |

### Follow-up: the Admin › Users role box (13 December 2026)

After your OK, the last plain list on the site, the role box in Admin › Users, now uses the shared animated picker (`controls/Dropdown.tsx`, which gained `floating`, `busy` and an option `hint`; `role-pick` styles). The Accounts table also shows name, nickname and email in one "Account" column.

| Check | Result |
|---|---|
| Typecheck | Pass (API and web) |
| API integration tests | **82 / 82 pass** |
| Web unit tests | **37 / 37 pass** |
| Production build | Pass. Main JS **595.68 kB** (+1.4 kB for the floating list), under the 600 kB warning; the admin chunk is 51.66 kB |
| Playwright | compare, redesign and round 2 specs: **91 pass, 9 skipped, 0 fail** (desktop and phone; they cover the shared picker's other uses: Compare, Home, Food and the snack plan); journeys: see the last row |
| Role box, in a separate test browser | Signed in with the local test Admin account in a separate Chrome window run by a script, so the in-app browser's own sign-in was untouched. At 1440 px all 90 role boxes are 165 px wide, none is cut, and no `<select>` is left on the page. The table is exactly as wide as its box (916 px), so nothing slides under the sticky actions column, and rows are 65–105 px tall (about 190–230 px before). The list is drawn over the page (in `document.body`), fully on screen and on top of the rows below. Each role is read out with its one-line description, and the current one is marked. A click outside closes it. On the keyboard, ArrowDown opens it on the current role, ArrowDown again moves to "Stall Owner", Escape closes it and focus stays on the box. Picking "Stall Owner" with Enter showed the saving ring, kept focus on the box and showed "Role updated for …". Changing it back with the mouse made the throwaway e2e account a User again (checked through the API). A box near the bottom of the window opens its list upwards. At 375 px the list stays inside the screen, follows the box when the table scrolls sideways, and closes when the page scrolls the box away; the page itself never scrolls sideways. Checked in the dark and light themes; a deactivated account shows a grey avatar. After the first runs the list was also set to close if the table is scrolled sideways until the box is off screen; this path was not reached in the check, because at 375 px the table can only scroll the box to 74 px from the left edge, where the list rightly stays open and follows it (every other check above was repeated after this change and passed). No errors in the console. One earlier run of the script read the nickname from the wrong column after the table change and stopped before changing that test account back; it was set back to User straight away and checked through the API |
| Journeys | Run on its own after the sign-in limit's 15-minute window: **29 pass, 1 skipped, 0 fail** (desktop and phone). All browser tests: **120 pass, 10 skipped, 0 fail** |

### Follow-up: the Food page "Sort by" box (12 December 2026, later in the evening)

Your screenshot of Food showed "Sort by" still as the browser's plain list. It now uses the shared animated picker (`controls/Dropdown.tsx`, `explore-sort` styles). The picker gained an optional short name for the closed box (`short`), so the two price orders read "Lowest price" and "Highest price" there and nothing is cut off.

| Check | Result |
|---|---|
| Typecheck | Pass (API and web) |
| API integration tests | **82 / 82 pass** |
| Web unit tests | **37 / 37 pass** |
| Production build | Pass. The four sort icons first pushed the main JS to **600.35 kB**, just over the 600 kB warning limit. The parts of `components/ui.tsx` that only on-demand pages use (ratings, the star input, the form status line, the confirm dialog, form fields, the page intro, breadcrumbs) moved to `components/uiExtra.tsx`. `ui.tsx` re-exports them, so no import changed. Main JS is now **594.24 kB** with no warning, and the moved code is its own small chunk, loaded with the pages that use it |
| Playwright | compare, redesign and round 2 specs: **91 pass, 9 skipped, 0 fail** (desktop and phone), run both before and after the move; journeys: see the last row (all browser tests: **120 pass, 10 skipped, 0 fail**) |
| Sort box in the browser | At 1556 px, the width of your screenshot, the pill ends the toolbar row and is the same height as the fields beside it. The list opens from its right edge over the market cards, 292 px wide with every name in full. The choices slide in, and the check sits on the chosen order. Picking "Average price: low to high" sets `?sort=price_asc` and the box shows "Lowest price". The cards re-sort cheapest first (NT$30, 31.7, 40, 42.5, 43.8) and fall in, the page doesn't jump, and focus returns to the box. With the keyboard, ArrowDown opens it, End moves to "Name (A–Z)" and Enter picks it (`?sort=name`). At 1556, 1024, 768 and 375 px no name on the closed box is cut, the open list stays inside the screen, and nothing scrolls sideways on phones. On the phone the list covers the market cards fully once its fade-in ends. Checked in the dark and light themes |
| After the move | The item page (Gua Bao at Fengjia Firegrill) still shows its breadcrumbs, its rating and the star input; no error page |
| Journeys | Run on its own after the sign-in limit's 15-minute window, after the move: **29 pass, 1 skipped, 0 fail** (desktop and phone; these include writing, editing and deleting a review, which use the star input and the confirm dialog) |

### Follow-up: the stall photos, the Top 10 panel and the budget filters (12 December 2026, evening)

After your OK the photos were downloaded and loaded, and the two spots from your screenshots were fixed: the Top Rated Dishes hover panel on Home and the plain dropdowns in the snack plan's "All bites within your budget".

| Check | Result |
|---|---|
| Download (`python -I tools/dish-photos/fetch.py <empty folder>`) | **79 files, 24 MB**, all from Wikimedia Commons, every one a valid JPEG or PNG. The first run stopped after 38 files on a connection timeout and left one empty file (deleted). `fetch.py` now retries on network errors as well as on 429/503, and writes a file only after a complete download. The second run fetched the other 41 |
| Convert (`node tools/dish-photos/build.mjs <folder>`) | 26 dish photos, 74 stall listing photos, 5 dishes without a dish photo. 158 new WebP files (11.1 MB) and `database/reference-photos.sql`, `docs/MEDIA_SOURCES.csv` written. The 10 old files of the replaced and removed photos were deleted (0.9 MB). The folder now holds 200 files (14.3 MB) |
| Load (`npm run db:seed-demo`) | Listings with a photo: 80 → **84 of 96** |
| Database check (read-only script) | 74 listing photo rows, 74 files on disk; 0 rows pointing at another dish; 0 files used twice; 0 stall photos equal to their dish's header photo; 26 dish photo rows |
| Media audit with HTTP requests | `npm run media:audit -- --http http://localhost:5173 --write docs/MEDIA_AUDIT.md`: 96 public listings: 1 owner photo, **74 stall reference photos**, 9 on the dish's reference photo, 12 with no photo (5 dishes). **316 files and requests checked, 0 problems**. The audit now counts the stalls' own photos apart from the dish photo and no longer calls the cartoon a "placeholder" |
| Typecheck | Pass (API and web) |
| API integration tests | **82 / 82 pass** |
| Web unit tests | **37 / 37 pass** |
| Production build | Pass (main JS 599.5 kB) |
| Playwright | compare, redesign and round 2 specs: **91 pass, 9 skipped, 0 fail** (desktop and phone); journeys (run on its own because of the sign-in limit): **29 pass, 1 skipped, 0 fail** |
| Photos in the browser | Beef Noodle Soup: the header plus three stall cards show 4 different photos, none broken, each card with its "Reference photo" badge. Gua Bao's new header shows one serving with its credit line. The item page of Gua Bao at Fengjia Firegrill shows that stall's photo with its own credit and Source link. At 375 px each Price Comparison row shows its own photo with the short "Ref. photo" tag (59 px inside the 72 px picture), and nothing scrolls sideways. All 5 new header photos load in both sizes; the old files are gone. Winter Melon Tea shows its cartoon, and its stall cards show their stall signs |
| Top 10 hover panel | Measured at 1024, 1280, 1440 and 1920 px: no line or chip is cut anywhere, and the panel ends 8–9 px above the neighbour's name. At 1024 px it shows the description and both links (the chips and the stall line are left out whole). At 1280 px it shows the name, description and chips. At 1440 and 1920 px everything shows. Screenshot at 1440 px: the full Gua Bao description, whole chips, "Dish page · Compare prices" |
| Budget filters | At 1280 px: two columns of 371 px beside "Your budget", and "All markets", "All categories" and "Price: low to high" all show in full. Market opens with the market photos, its options stagger in and the check pops. Picking Fengjia gives "21 bites fit", "Clear filters" appears, and the new cards fall in. At 375 px: one column, no sideways scroll. Bites without a photo show their cartoon (0 empty camera boxes). No console errors on the pages checked (the errors listed came from the dev server swapping in edited files; they were gone after a reload) |

### Follow-up: a different photo for each stall (12 December 2026, later)

Migration `008_listing_reference_photos.sql` (new table `Menu_Item_Reference_Photo`) was applied to the local database with `npm run db:migrate`. At the time of this run the photos still waited for approval, so no listing photo rows existed yet (they were added in the next run, above).

| Check | Result |
|---|---|
| Typecheck | Pass (API and web) |
| API integration tests | **82 / 82 pass**. New `listing-photos.test.ts` (5): the dish header keeps the dish photo; a listing without its own photo uses the dish photo; a listing with one shows it on the dish page, Price Comparison, the offers list and its item page (with width, height, credit and source); the photo is ignored once the listing is changed to another dish; deleting the listing deletes its photo |
| Web unit tests | **37 / 37 pass** |
| Production build | Pass (main JS 599 kB, unchanged) |
| Playwright, after the short "Ref. photo" tag was added | compare, redesign and round 2 specs: **91 pass, 9 skipped, 0 fail**; journeys (run on its own because of the sign-in limit): **29 pass, 1 skipped, 0 fail**. API 82 / 82 and web 37 / 37 again, build passes |
| Playwright (compare, redesign and round 2 specs) | **89 pass, 9 skipped, 0 fail**. Then `round2.spec.ts` got a new check (a stall card with its own reference photo shows it next to the stall signs, labelled "Reference photo" on desktop and with the short "Ref. photo" tag on phone rows) and the existing stall-card check now reads the dish's photo name from the API instead of hard-coding it, so it keeps working when a main photo is replaced: both pass on desktop and phone |
| Browser check (in-app browser) | With one temporary row (Park Lane Beef Noodles' beef noodle soup given another photo file), the Beef Noodle Soup page showed that photo with its "Reference photo" badge on Park Lane's card only, the other stalls kept their stall signs, and the item page caption showed that photo's own credit and Source link. At 375 px the same card showed the short "Ref. photo" tag inside its 72 px thumbnail (59 px wide, clear of the edges), and the stall's menu rows showed it in the top corner, not touching the cartoon sticker; at desktop width the card kept the full badge and the short tag stayed hidden. The row was deleted afterwards (0 rows left) |

## Round 2 run (11 December 2026, evening)

Photo hero, market photos, Top 10 story panel and the Price Comparison redesign, built in the isolated copy (web on 127.0.0.1:5174, own databases) from the reviewed plan (`/plan-design-review` and `/plan-eng-review`). Same machine and database.

| Check | Result (in the copy) |
|---|---|
| Compare contract first | `e2e/compare.spec.ts` (12 behaviours of today's Compare: address params, default dish, counts only for the chosen market, an unlisted dish stays selected, no stale numbers while loading, status line and per-market counts, empty market, Query C numbers and note, the dish-page link, the 10 s refresh and its pause in hidden tabs, the budget finder; plus "In plan ×N" elsewhere in `journeys.spec.ts`) was written and passed **22 / 22 on the old page before any change**, then **22 / 22 on the new page** (run twice) |
| Typecheck and production build | Pass. Main JS 581 kB (183 kB gzip); Price Comparison now loads on demand as its own 19 kB chunk (it had pushed the main bundle to 600.06 kB, just over the 600 kB warning limit) |
| API integration tests | **77 / 77 pass** (5 new in `redesign.test.ts`: the Top 10 story fields, stalls counted like Compare so an unavailable listing is left out, no ingredients when none are recorded, at most five ingredients in name order, Compare's description and poster keys) |
| Web unit tests | **20 / 20 pass** (3 new in `homeData.test.ts`: the Top 10 story reads one sentence per part with no doubled full stop, keeps an ending ellipsis or closing quote, and says nothing about stalls when none sells the dish) |
| Playwright, desktop + mobile | **118 pass, 10 skipped, 0 fail** across all specs (testing-verification runner desk; 107 / 9 before the tester desk added 6 checks: the story's ingredients and Compare's stall count, the story by keyboard, Best rated ties, reference photo or poster on cards, the dish poster in the box and summary, a click outside closes a box). `round2.spec.ts` adds the hero (background found first, chicken loaded, a missing chicken leaves no broken image), market photos with the poster fallback, the Top 10 story (read as the card's description, hover with no layout shift, ends above the neighbour's name at 1280 and 1440 px, Escape, left side for the last columns, the button below 1024 px and on phones), the Market box by keyboard (arrows, Home/End, typeahead, Enter, Escape, focus back), the Dish box search, the highlight kept through a list refresh, View more (focus on the first new stall, Show fewer, kept through a refresh that changes a price), "That's every stall", chip ties, card links, errors with Retry, phone rows, 44 px targets, Add then Remove from plan on a card, and reduced motion |
| Market photo contrast (D10) | Weakest text over any market photo: **10.35 : 1** against the brightest pixel behind it (12 cards: Home and Food, light and dark; target 4.5 : 1) |
| Home largest paint (D25) | Local dev server, median of 3 cold loads. Before (current site): 300 ms desktop (the cutlet poster), 244 ms phone (the headline). After: 244 ms desktop, 260 ms phone, both on the new background `<img>`. A local server says little about real networks; the point is that the browser finds the background at once instead of after the stylesheet |
| Visual sweep | Home and Compare at 390, 768, 1024, 1280 and 1440 px, light and dark: no console errors. Fixed on the way: the dropdown's "keep the highlight visible" call scrolled the whole page; the end card took space while fading out after View more; the tablet summary row was squeezed; the screen-reader story doubled full stops ("sweetened.. Main ingredients"); Compare now passes only a positive whole number from `?dish=` to the API (the old page passed the raw value). After these last two fixes: typecheck pass, web 20 / 20, and the Top 10 and Compare contract checks 29 pass, 5 skipped |

## Final redesign run (11 December 2026)

Built first in an isolated copy (own databases, web on 127.0.0.1:5174) with three Home and three Food options; Home A and Food A were chosen and copied here. Same machine and database (MariaDB 10.4, XAMPP).

| Check | Result (in the copy) |
|---|---|
| Typecheck and production build | Pass. Main JS 586 kB (184 kB gzip) |
| API integration tests | **72 / 72 pass** (8 new in `redesign.test.ts`: the dessert ENUM and filter, a bad category refused, cross-market ranking, More to Explore without a market, the `/api/top-bites` shape, draft-only dishes never ranked) |
| Web unit tests | **11 / 11 pass** (5 new in `homeData.test.ts`: top 10, ties, More to Explore merge, "Top at" badges) |
| Playwright journeys, desktop + mobile | **50 pass, 4 skipped** (desktop-only checks on the phone project). `redesign.spec.ts` adds header order and `aria-current`, Home section order with 10 + 5 posters, market card → filtered Food, market selection with refresh and Back, the type-then-click race, combined filters checked against the API, Dessert, the visiting guide by keyboard and hover with no layout shift, 5 columns at 1280 and 1440 px, `/markets` redirects, and no photos on Home or Food |
| Layout and theme sweep | Home and Food at 390, 768, 1024, 1280 and 1440 px, light and dark: no console errors, no sideways scrolling, no text below WCAG AA contrast |
| Keyboard | All 36 tab stops checked on Home and Food show a visible focus style |
| Stress | 70-character dish names wrap inside the card; empty results offer Clear all filters; four quick market clicks end on the right results |
| Price Comparison regression | Pixel comparison with the Update 2 page: identical except the intended "Dessert · 2 listings" label |

Note: the API allows 20 sign-in and register requests per 15 minutes outside test mode, so running the journeys several times in a row makes the sign-in tests fail with 429 until the window passes.

**After copying into this project:** `npm install` added `@fontsource-variable/bricolage-grotesque` 5.3.1 (OFL-1.1, no install scripts) and repaired the workspace links; `npm run db:migrate` applied `005` and `006`; `npm run db:seed-demo` re-ran. Then: typecheck pass; API **72 / 72**; web **17 / 17** (6 new in `useExploreState.test.ts`: shared links are read, cleaned of values the API would refuse, and written back); build pass; Playwright against http://localhost:5173 **44 pass, 4 skipped**. The three journeys that register or sign in were left out so the dev database gets no test accounts; they passed in the copy. Dev data: 2 dessert dishes, all 31 dishes have poster art, a bad category returns 400.

## Update 2 run (9 December 2026, evening)

Same machine and database (MariaDB 10.4, XAMPP). Dev data = `seed.sql` + `demo-expansion.sql` + `reference-photos.sql`. The U2-01…U2-09 view of this evidence is in [UPDATE_2_CHECKLIST.md](UPDATE_2_CHECKLIST.md).

| Check | Command | Result |
|---|---|---|
| API and web typecheck | `npm run typecheck` | Pass |
| API integration tests (recreated `taichung_night_bites_test`) | `npm test` | **64 / 64 pass** (13 new in `update2.test.ts`) |
| Web unit tests | `npm test` | **6 / 6 pass** |
| Production build | `npm run build` | Pass. Main JS 611 kB (189 kB gzip): Vite's 600 kB chunk warning, not yet split |
| Playwright journeys, desktop + mobile | `E2E_CHANNEL=chrome`, `E2E_BASE_URL=http://localhost:5173`, `--workers=1` | **29 pass, 1 skipped** (15 tests × 2 projects; the sign-in illustration check is skipped on the phone project because that panel only exists from 1024 px) |
| Media audit with HTTP requests | `npm run media:audit -- --http http://localhost:5173` | 96 public listings: 1 owner photo, 79 reference photos, 16 placeholders (5 unsourced dishes). 108 files and URLs checked, **0 broken** (`MEDIA_AUDIT.md`) |
| Compare counts, API vs SQL | script: every dish × {All, Tunghai, Fengjia, Yizhong} × {picker count, rows, summary} | 32 dishes, 384 comparisons, **0 mismatches** |
| Affordable offers at NT$100 | `/api/offers?max_price=100` vs SQL | API total 62 = SQL 62 (includes 4 at exactly NT$100, 10 unrated, 1 rated below 3); 8 hidden listings at ≤ NT$100 correctly left out. NT$101 exclusion is asserted in the test DB (dev data has no NT$101 listing) |
| Responsive and theme sweep | Playwright script: 10 pages × 360/390/768/1024/1440 px × light/dark | 100 checks: no sideways scrolling, no broken images, every `h1`/`h2` fully opaque, no console errors. First pass flagged the hidden sign-in illustration below 1024 px; it is now `loading="lazy"` so phones do not download it |

**New API tests (`update2.test.ts`):** all eligible offers ≤ NT$100 reachable across pages with a stable total (including a page past the end, which used to report 0 and is fixed), unrated and 1-star offers included, NT$101 and drafts excluded; the Braised Pork Noodles fixture 2/1/1/0 → 3/1/1/1 → 4/2/1/1 → 5/2/2/1 through the real Stall Owner endpoints, checked in the dish picker, rows, summary and market chips; drafts never count; photos and reviews do not change counts or the NT$110 mean; a display-name edit keeps the listing; archive, sold out and suspension each drop the count and restoring brings it back; near-duplicate dish names get `409 duplicate_dish`; server messages say "Stall Owner".

**Browser checks (in-app browser):** fly-to-cart created one `aria-hidden`, `pointer-events: none` copy of the dish photo, removed it after the animation, and pulsed the basket; removing a plan row faded it out and the server and page agreed afterwards (the test plan was emptied again); a reference-photo item page showed the photo, the "Reference photo" badge, the creator/licence caption and the Commons Source link; the hero, Explore, a market page, Compare and the sign-in page were looked at in both themes.

**Not done in Update 2:** reduced motion was checked through Playwright's emulation and CSS assertions, not by eye; no Lighthouse or axe audit; no slow-network simulation; nothing deployed.

**CI after the push:** GitHub Actions run #2 on commit `aeeaa0f` (workflow `ci.yml`, MySQL 8.4 service; what it runs is listed in the README) passed in 2 m 20 s. Its one annotation is GitHub's notice that `actions/checkout@v4` and `actions/setup-node@v4` target the deprecated Node 20.

## Upgrade run (earlier on 9 December 2026)

### Automated

| Check | Command | Result |
|---|---|---|
| API and web typecheck | `npm run typecheck` | Pass |
| API integration tests (real DB, recreated `taichung_night_bites_test`) | `npm test` | **51 / 51 pass** (22 original + 29 upgrade) |
| Web unit tests (market hours, Asia/Taipei, past midnight) | `npm test` | **6 / 6 pass** |
| Production build | `npm run build` | Pass. Main JS 600 kB (186 kB gzip). Owner and admin areas are separate lazy chunks |
| Playwright journeys, desktop and mobile | `E2E_CHANNEL=chrome`, `E2E_BASE_URL=http://localhost:5173`, `--workers=1` | **18 / 18 pass** (9 tests × 2 projects) |

The first Playwright run used two workers against the dev server and had 2 timing failures (a page and a sign-up still loading after 5 s while Vite compiled on demand). The expect timeout is now 10 s, and the run with one worker passed in full.

#### What the API tests cover (`apps/api/test/`)

- **Original:** query A keeps first-place ties and excludes dishes under 3 reviews; query B peanut/unknown cases; query C without fan-out; database CHECK and UNIQUE rules; CSRF; own-review edit/delete; inactive users; admin-only routes; delete blocked while dependents exist; last-admin protection; transactional dish save.
- **Upgrade (`upgrade.test.ts`):**
  - Migration on legacy-shaped data keeps every row and leaves old listings public; new rows default to private.
  - Registration: user and store-owner types; a `role` field is never accepted; admin needs a valid single-use invite; only the invite hash is stored.
  - Guests are blocked from cart and reviews on the server.
  - Pending/suspended stalls and draft listings stay hidden, including from offers and price statistics; applicant details never appear publicly.
  - Top-rated bites rank ties together and list under-threshold dishes separately.
  - Budget Cart: 200 → 80 → 30 → 0, remove 50 → 50; over-budget refused; quantity limits; client prices ignored; hidden listings refused; another user's plan refused; price-change acknowledgement; unavailable lines; concurrent adds never overspend.
  - Owners: owner role required; another owner's stalls look missing; no menu items before approval; cannot review own stall; full application lifecycle with history and independent approval; listings start as drafts.
  - Photos: re-encoded and served; fake or tiny files refused; photos of hidden listings private; files deleted with the photo; limit of 8.

#### What the Playwright journeys cover (`e2e/journeys.spec.ts`)

Update 2 added: `/credits` now shows the not-found page and the footer has no Credits link; reduced motion drops travel but keeps fades; beige/white light and warm dark palettes; both illustrations load under real HTML text; a reference photo is labelled and credited; the account type reads "Stall Owner".

Upgrade run: guest browse/filter/compare and the review sign-in prompt; deep links (including `/plan`, and `/credits` before Update 2 removed it); guest plan prompt with return path and `401` from `/api/cart`; register from the review prompt, then post, edit and delete a review; the budget arithmetic in the browser; a normal user refused from `/admin` and `/owner` (and `403` from the owner API); guests redirected from `/owner` to sign in; theme persists and is set before first paint; reduced motion shows content immediately.

These runs create a few `e2e_…@example.test` accounts and one snack plan in the dev database. Run `npm run db:reset` to return to the plain seed.

### Manual browser checks (in-app browser, dev server)

- **Themes:** Home, market, stall, dish, item, plan, account, owner and admin pages in light and dark. The toggle persists after reload; with no saved choice the site follows the device setting.
- **Layout:** no horizontal scrolling at 360, 390, 768, 1024 and 1440 px on Home, Markets, a market, Explore, Plan, an item, a stall, a dish, Compare, Credits, Account, the admin pages and the owner pages. Four overflow bugs were found and fixed (header at 360 px, the admin/owner side menu on phones, the item page review column, and screen-reader labels inside the admin table at 768–1024 px).
- **Guest flow:** "Add to plan" as a guest → sign in → back on the same item → budget dialog → added, toast "NT$150 left of your NT$200 budget".
- **Sign-in:** choosing the wrong account type explains the mismatch and offers the right one; signing out from Account goes to Home.
- **Owner:** overview, menu by category, publish and sold-out controls; photo dropped onto the drop zone, uploaded with progress, became the cover, appeared in the public gallery and lightbox, then deleted; a corrupt file showed the server's message with "Try again" and kept the existing cover; cancelling an upload rejected cleanly and saved nothing. The uploads folder was empty afterwards.
- **Admin:** dashboard with pending-application banner, applications list and detail, reject without a reason refused ("Give the owner a reason."), invitations page.
- **Footer and Credits (before Update 2 removed the Credits page):** market addresses in English and Chinese with Directions links; contacts as plain text with the preview note; Credits lists photo sources and software.

## Not done / known limitations

- **CI has not run on this change** (not pushed).
- Not tested against MySQL 8.4 in this session.
- No Lighthouse or axe audit. Keyboard use was checked by hand on the main flows only.
- Slow networks were not simulated, so the Cancel upload button was exercised through the upload function rather than clicked mid-upload.
- A server restart with uploaded photos was not separately tested (photos are files on disk plus database rows).
- Market addresses come from the brief and were not re-checked (see `SOURCES.md`).
