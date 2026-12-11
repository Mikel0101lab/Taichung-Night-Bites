# QA record

This file records only checks that were actually run, on 9 December 2026, on Windows 11 with Node 20.19.6. The database was **MariaDB 10.4 from XAMPP**, not MySQL 8.4. The Docker MySQL 8.4 service is provided but was not used. Nothing was deployed. The R1–R10 view of the same evidence is in [UPGRADE_CHECKLIST.md](UPGRADE_CHECKLIST.md).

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
