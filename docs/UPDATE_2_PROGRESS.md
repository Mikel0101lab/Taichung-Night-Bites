# Update 2 progress

Last updated 9 December 2026. Brief: `Taichung_Night_Bites_Update_2_Prompt.md` (U2-01 … U2-09). Status per requirement with evidence: [UPDATE_2_CHECKLIST.md](UPDATE_2_CHECKLIST.md). Test record: [QA.md](QA.md). Numbers: [UPDATE_2_COVERAGE.md](UPDATE_2_COVERAGE.md).

## State

- All nine changes are implemented and pushed: commit `aeeaa0f` on `main` (with the earlier upgrade, `f4429e1`). GitHub Actions CI run #2 on `aeeaa0f` (MySQL 8.4 service) passed in 2 m 20 s. Nothing is deployed.
- Passing now: `npm run typecheck`, `npm test` (API 64/64, web 6/6), `npm run build`, Playwright 29 passed + 1 skipped by design (desktop and phone), `npm run media:audit -- --http …` (0 broken), responsive sweep (100 checks, 0 problems).
- Dev database `taichung_night_bites_dev` has migrations 003–004, the demo expansion and the reference photos applied, and still holds the locally created accounts and listings.

## Open items, in order

1. **Redraw the review-panel illustration (U2-02 gap).** The brief wants the Yizhong photo's narrow-lane perspective with awnings, small blank signs, warm lights and strolling visitors, and a calm lower area for the copy. The current art is a single stall front. Edit `review_panel()` in `tools/illustrations/draw.py`, then run `python tools/illustrations/draw.py tools/illustrations` and `node tools/illustrations/render.mjs`, and look at `/account` at 1024 and 1440 px in both themes.
2. **Five dishes without photos (U2-03 gap):** Torched Beef Cubes, Brown Sugar Pearl Milk, Fried Shrimp Rolls, Passion Fruit Green Tea, Taiwanese Pickled Cabbage (16 public listings). Options: a fresh licensed search (Commons, Openverse; check every image and licence), photos the site owner takes or owns (add as owner uploads or as a reference row with their own credit), or accept the placeholder. To add a photo: append to `tools/dish-photos/manifest.json` (move the dish out of `unsourced`), run `python -I tools/dish-photos/fetch.py <new empty dir>`, then `node tools/dish-photos/build.mjs <that dir>` and `npm run db:seed-demo`, then `npm run media:audit -- --write docs/MEDIA_AUDIT.md`.
3. Optional polish: split the 611 kB main JS chunk (Vite warns at 600 kB); run axe/Lighthouse on Home, Plan, an item page and the Stall Owner photo page; a slow-network pass over upload and cart; move the CI workflow to `actions/checkout@v5` and `actions/setup-node@v5` (GitHub warns that the v4 actions target the deprecated Node 20).

## Decisions made (reversible)

- Reference photos are mapped by dish **name** in `database/reference-photos.sql`, so they apply to any database with those dishes. The `dish_id_after_db_reset` column in `MEDIA_SOURCES.csv` is for a fresh `db:reset` only; this dev DB has an owner-created dish at id 23, so its expansion dishes sit at 24–32.
- The demo expansion's reviews changed the first-place dishes and removed the ties the original seed showed in the demo. The tie rule is still covered by the API test fixture; `DEMO.md` lists the new first places. If ties should be visible in the live demo again, adjust ratings in `database/tools/generate_demo_expansion.py` and regenerate.
- The brief's Braised Pork Noodles fixture lives in the test database (`apps/api/test/update2.test.ts`). The dev data keeps its own counts (2 / 1 / 0 / 1).
- The sign-in illustration loads lazily because its panel is hidden below 1024 px.
- `/credits` falls through to the standard not-found page rather than redirecting.

## How to resume

```powershell
npm run dev                      # API :3001 + web :5173
npm test                         # recreates taichung_night_bites_test
$env:E2E_CHANNEL = "chrome"; $env:E2E_BASE_URL = "http://localhost:5173"; npx playwright test --workers=1
npm run media:audit -- --http http://localhost:5173
```

The downloaded originals of the reference photos are not kept in the repository (only the WebP outputs are). `fetch.py` downloads them again from the manifest into any new empty folder.
