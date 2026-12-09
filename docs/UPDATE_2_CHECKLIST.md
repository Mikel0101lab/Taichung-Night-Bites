# Update 2 checklist (U2-01 … U2-09)

Status on 9 December 2026. ✅ done and verified · ⚠️ done with a stated gap · ❌ not done. Test evidence is from the runs recorded in [QA.md](QA.md) ("Update 2 run"); coverage numbers are in [UPDATE_2_COVERAGE.md](UPDATE_2_COVERAGE.md). Update 2 is commit `aeeaa0f` on `main`, pushed; GitHub Actions CI passed on it (MySQL 8.4). Nothing is deployed.

| # | Requirement | Status |
|---|---|---|
| U2-01 | Beige/white redesign, warm dark mode | ✅ |
| U2-02 | Two cartoon illustrations | ⚠️ review panel lacks the lane and visitors |
| U2-03 | Real photos for seeded menu items | ⚠️ 26 of 31 dishes; 5 unsourced |
| U2-04 | All bites within the remaining budget | ✅ |
| U2-05 | Coordinated motion system | ✅ |
| U2-06 | "Stall Owner" label | ✅ |
| U2-07 | Scoped, live comparison counts | ✅ |
| U2-08 | Richer, repeatable dev data | ✅ |
| U2-09 | Credits page removed | ✅ |

## U2-01 Beige-and-white palette ✅

- **Files:** `apps/web/src/styles.css` (light and dark `--tnb-*` tokens from the brief, plus `border-strong`, `focus`, `success`, warm shadows and night colours; `@theme` mapping; focus rules), `components/ui.tsx` and `components/Toast.tsx` (semantic success instead of accent green), `components/ui.tsx` `LogoMark`, `public/favicon.svg`, `index.html` and `lib/theme.tsx` (theme colour `#f5efe6` / `#1b1815`), `pages/owner/OwnerApp.tsx` (selected-row style that avoids supporting text on soft accent, 3.99:1).
- **Boxed hero headline:** caused by the browser focus outline on the `h1` after route focus moved to it. Programmatic focus targets (`[data-page-heading]`, `main[tabindex='-1']`) no longer draw an outline; keyboard focus on controls keeps the 2 px ring.
- **Width:** content max 1240 px (`.container-page`).
- **Evidence:** Playwright asserts the page `rgb(245,239,230)` and card `rgb(255,255,255)` in light, `rgb(27,24,21)` / `rgb(36,32,28)` in dark, desktop and phone. The responsive sweep found 0 problems over 100 page × width × theme checks. Home, Explore, a market, Compare, an item page and sign-in were viewed in both themes. No green brand surface remains (`grep` of `apps/web/src`).
- **Unresolved:** no axe or Lighthouse contrast audit was run; contrast ratios are hand-calculated.

## U2-02 Two cartoon illustrations ⚠️

- **Files:** `tools/illustrations/draw.py` (draws both as SVG from simple shapes), `tools/illustrations/render.mjs` (sharp → WebP), sources `tools/illustrations/night-market-hero.svg` and `night-market-review-panel.svg`; outputs in `apps/web/public/images/illustrations/`; wired in `content/assets.ts`, `pages/Home.tsx` (`<picture>` with a mobile crop below 768 px) and `pages/Account.tsx` (`AuthShell`).
- **How they were made:** written by Claude as a Python script that places vector shapes; no image-generation model, no tracing of the source photos, no text, logos, brands or UI in the art. All copy over them is HTML.
- **Hero:** 2200×1000 (about 2.2:1): market gate, lane of striped stalls, lantern strings, simplified crowds, a darker calm left side; separate portrait crop for phones. Matches the brief.
- **Review panel:** 1000×1150, a single drink stall with a vendor, lanterns and a calm lower band for the copy.
- **Evidence:** Playwright checks both images load with the real heading and copy on top; screenshots at 390 px (hero crop) and 1024 px (panel).
- **Gap:** the brief asked the review panel to keep the Yizhong photo's narrow-lane perspective and strolling visitors. This version has neither. Redrawing it in `draw.py` is the first next task in `UPDATE_2_PROGRESS.md`.

## U2-03 Real food photos ⚠️

- **Files:** `tools/dish-photos/manifest.json` (dish → Commons file, chosen by hand), `fetch.py` (Commons API: licence, author, source page; downloads), `build.mjs` (WebP 480/1200, never upscaled, metadata stripped; writes the SQL and CSV), `database/migrations/003_dish_reference_photos.sql`, `database/reference-photos.sql`, `apps/web/public/images/dishes/` (52 files), API joins in `sql/queries.ts`, `routes/public.ts`, `routes/cart.ts`, `routes/owner.ts`, UI in `components/Photo.tsx` and every card/list page, `apps/api/src/scripts/media-audit.ts` (`npm run media:audit`), `docs/MEDIA_SOURCES.csv`, `docs/MEDIA_AUDIT.md`.
- **Order:** owner upload → curated reference photo for the exact dish → placeholder. Reference photos carry a "Reference photo" badge, a tooltip, and on the item page a caption with creator, licence and Source link. Owner uploads are never touched.
- **Licences:** CC0, public domain, CC BY, CC BY-SA only; checked by `fetch.py` from the Commons metadata. Every candidate was viewed on a contact sheet and its Commons description read before picking; candidates were rejected when the description showed a different food or no food at all (a Filipino banana dessert offered for brown sugar milk, Indonesian bakmi for braised pork noodles, a shop bag for pepper buns) or a less representative version.
- **Evidence:** the media audit with HTTP requests checked 108 files/URLs, 0 broken. Playwright opens a reference-photo listing and checks badge, credit, Source link and that the image decoded.
- **Gap:** 5 dishes (16 public listings) have no accurate licence-compatible photo: Torched Beef Cubes, Brown Sugar Pearl Milk, Fried Shrimp Rolls, Passion Fruit Green Tea, Taiwanese Pickled Cabbage. They show "Photo coming soon". Photo coverage is 80 of 96 listings, not 100 %. Some photos show the same dish photographed outside Taiwan (noted per row in the CSV).

## U2-04 All bites within the remaining budget ✅

- **Files:** `sql/queries.ts` (`offers()` with `ELIGIBLE_OFFER`, `COUNT(*) OVER ()`), `routes/public.ts` (`/api/offers`; a page past the end now reports the real total), `validate.ts` (`offersQuery`), `pages/Plan.tsx` (`AffordableOffers`: "All bites within your budget", 12 per page, server-side market/category/search/sort, page reset when the remaining budget changes).
- **Evidence:** `update2.test.ts`: every eligible offer at ≤ NT$100 is reached across pages with a stable total, unrated and 1-star offers included, NT$101 and drafts excluded, NT$101 included at NT$101. Dev data: API total 62 = SQL 62. Earlier browser run: the list shrank after adding an item and came back after removing it.

## U2-05 Motion system ✅

- **Files:** `apps/web/src/lib/motion.ts` (durations, easing, Motion presets, `flyToCart`), `styles.css` (`--dur-*` tokens, `anim-hero-art`, `hero-step-*`, `anim-results`, `anim-value`, `cart-receive`, `fly-ghost`, press feedback, reduced-motion rules), `components/ui.tsx`, `Layout.tsx` (presets, `data-cart-target`), `AddToPlan.tsx` (flight after the server accepts), `pages/Plan.tsx` (`AnimatePresence` row exit, value tint), `pages/Home.tsx`, `pages/Explore.tsx`, `components/Photo.tsx` (gallery cross-fade).
- **Evidence:** in the browser the flight created one `aria-hidden`, non-interactive copy that was removed afterwards; the row exit faded and the server and page agreed. Playwright with reduced motion checks the hero art becomes a plain fade, the heading has no animation or transform, and content is fully visible. Durations follow the brief's table (DESIGN.md → Motion).
- **Unresolved:** reduced motion was verified by emulation and CSS assertions, not watched by eye; no slow-network run.

## U2-06 "Stall Owner" ✅

- **Files:** `content/site.ts` (`ROLE_LABEL`), `components/Layout.tsx`, `pages/Account.tsx`, `pages/owner/OwnerApp.tsx`, `pages/admin/AdminApp.tsx`, `pages/MenuItemDetail.tsx`, `apps/api/src/auth.ts`, `routes/admin.ts`; docs README, DEMO, DEPLOYMENT, PROGRESS. The internal role value stays `owner`.
- **Evidence:** Playwright (account type reads "Stall Owner", no "Store owner" text), API test (server message says "Stall Owner").

## U2-07 Comparison scope and live counts ✅

- **Files:** `sql/queries.ts` (`compareDishOptions`, `compareDish`: one eligible set for picker, rows, stats and market chips; no review/photo joins in counts), `routes/public.ts`, `pages/Compare.tsx`, `lib/useApi.ts` (`LIVE_REFRESH_MS` 10 s quiet polling while the tab is visible; superseded requests are aborted so a slow response cannot overwrite a newer scope), `routes/owner.ts` (`normalizeDishName`, `409 duplicate_dish`, dish list with aliases and stall counts), `database/migrations/004_dish_aliases.sql`, `pages/owner/OwnerApp.tsx` (searchable catalog picker, similar-dish warning).
- **Evidence:** `update2.test.ts` builds the brief's fixture in the test DB through the real Stall Owner endpoints: 2/1/1/0 → 3/1/1/1 → 4/2/1/1 → 5/2/2/1, checked in picker, rows, summary and market chips; drafts never count; photos and reviews change neither counts nor the NT$110 mean; a display-name edit keeps membership; archive, sold out and suspension drop the count and restore it. Dev data: 384 API-vs-SQL comparisons, 0 mismatches. Live refresh observed in the browser (2 → 1 → 2 stalls in 3–6 s without reload).

## U2-08 Richer dev data ✅

- **Files:** `database/tools/generate_demo_expansion.py` → `database/demo-expansion.sql`, `apps/api/src/scripts/db-seed-demo.ts` (`npm run db:seed-demo`; refuses production and any database not ending in `_dev`/`_test`), `scripts/db-reset.ts` (applies it after `seed.sql`), root and API `package.json`.
- **Evidence:** 25 approved stalls (8/9/8), 32 dishes, 96 eligible offers, 245 reviews; NT$1–99 / 100–199 / 200–300 present in every market; boundaries 99/100/199/200/300; pending, rejected, suspended, draft, archived and sold-out fixtures hidden. A second run changed nothing. Existing accounts and passwords are untouched; legacy stalls are not assigned to the demo owner.

## U2-09 Credits removed ✅

- **Files:** `pages/Credits.tsx` deleted, route removed from `main.tsx`, footer link removed from `Layout.tsx`, `e2e/journeys.spec.ts`; provenance moved to `docs/SOURCES.md` and `docs/MEDIA_SOURCES.csv`; reference-photo credits stay next to each photo because their licences ask for attribution.
- **Evidence:** Playwright: `/credits` shows the standard not-found page and the footer has no Credits link. No "Credits" or "all artwork is original" text remains in `apps/web` (grep). There is no sitemap file to update.

## Checks not run

- No Lighthouse or axe audit; no slow-network simulation; no server-restart check of uploaded photos in this update. (CI on MySQL 8.4 did run after the push and passed.)
