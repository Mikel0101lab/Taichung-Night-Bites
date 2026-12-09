# Update 2 coverage reports

Measured on 9 December 2026 against the development database `taichung_night_bites_dev` (MariaDB 10.4, XAMPP) after `seed.sql` + `demo-expansion.sql` + `reference-photos.sql`, with `npm run dev` serving http://localhost:5173. "Eligible" means approved stall, published listing, available, price above 0 (`ELIGIBLE_OFFER` in `apps/api/src/sql/queries.ts`). The deterministic versions of these checks run in the separate test database: `apps/api/test/update2.test.ts`.

## 1. Affordable offers (U2-04)

| Measure | Value |
|---|---:|
| Eligible offers at ≤ NT$100 (SQL) | 62 |
| `/api/offers?max_price=100` total | 62 |
| …of which priced exactly NT$100 | 4 |
| …of which have no reviews | 10 |
| …of which average below 3 stars | 1 |
| Listings at ≤ NT$100 that are hidden (draft, archived, sold out, or stall not approved) and correctly left out | 8 |
| Eligible offers at ≤ NT$101 | 62 (the dev data has no NT$101 listing; NT$101 exclusion is asserted in the test DB) |
| All eligible offers | 96 |

The planner pages through this set 12 at a time with server-side market, category, search and sort filters. Every page reports the same total, including a page past the end.

## 2. Comparison counts (U2-07)

Distinct stalls with an eligible offer, per dish and scope. Every value was checked three ways through the API (dish-picker label count, number of rows, summary `stall_count`) against SQL: 32 dishes × 4 scopes × 3 views = 384 comparisons, **0 mismatches**.

| Dish | All | Tunghai | Fengjia | Yizhong |
|---|---:|---:|---:|---:|
| Beef Noodle Soup | 3 | 1 | 1 | 1 |
| Braised Pork Noodles | 2 | 1 | 0 | 1 |
| Braised Pork Rice | 3 | 1 | 0 | 2 |
| Brown Sugar Pearl Milk | 4 | 2 | 1 | 1 |
| Bubble Milk Tea | 4 | 1 | 2 | 1 |
| Fried Chicken Cutlet | 5 | 2 | 2 | 1 |
| Fried Shrimp Rolls | 3 | 0 | 2 | 1 |
| Fried Squid | 4 | 2 | 1 | 1 |
| Grilled Corn | 3 | 1 | 1 | 1 |
| Grilled Squid | 5 | 2 | 2 | 1 |
| Grilled Taiwanese Sausage | 3 | 1 | 1 | 1 |
| Gua Bao | 3 | 1 | 1 | 1 |
| Indonesian Red Fried Rice ¹ | 1 | 1 | 0 | 0 |
| Lemon Aiyu Jelly | 3 | 1 | 1 | 1 |
| Mango Shaved Ice | 3 | 1 | 1 | 1 |
| Night Market Steak | 3 | 1 | 1 | 1 |
| Oyster Omelette | 2 | 0 | 1 | 1 |
| Pan-fried Buns | 3 | 1 | 1 | 1 |
| Papaya Milk | 4 | 1 | 2 | 1 |
| Passion Fruit Green Tea | 3 | 1 | 1 | 1 |
| Peanut Ice Cream Roll | 2 | 0 | 1 | 1 |
| Pepper Bun | 2 | 1 | 0 | 1 |
| Popcorn Chicken | 4 | 2 | 1 | 1 |
| Sausage in Sticky Rice | 2 | 0 | 0 | 2 |
| Scallion Pancake | 3 | 0 | 2 | 1 |
| Spicy Hot Pot | 3 | 1 | 1 | 1 |
| Stinky Tofu | 3 | 0 | 1 | 2 |
| Sweet Potato Balls | 2 | 1 | 1 | 0 |
| Taiwanese Pickled Cabbage | 1 | 0 | 0 | 1 |
| Torched Beef Cubes | 5 | 2 | 2 | 1 |
| Winter Melon Tea | 2 | 1 | 0 | 1 |
| Xiaolongbao | 3 | 1 | 1 | 1 |

¹ Added by a Stall Owner account through the Stall Owner area on this dev database, not by any seed file. Genuine local data: the seed scripts leave it alone.

In the dev data Braised Pork Noodles is 2 / 1 / 0 / 1 (Tunghai and Yizhong). The brief's fixture (2 / 1 / 1 / 0 rising to 5 / 2 / 2 / 1) is built and checked step by step in the test database by `update2.test.ts`, because it needs destructive changes.

**Live refresh:** with Compare open on Braised Pork Noodles, one of its listings was marked sold out directly in the dev database; the open page's dish picker and summary went from 2 to 1 stall after 3.1 s and back to 2 after 6.1 s when restored, without a reload (refresh interval 10 s, `LIVE_REFRESH_MS`). The listing was restored to its exact previous state.

## 3. Demo-data coverage (U2-08)

Output of `npm run db:seed-demo` (run twice; the second run printed identical "Before" and "After" lines, so nothing was duplicated):

| | Value |
|---|---:|
| Approved stalls | 25 (Tunghai 8, Fengjia 9, Yizhong 8) |
| Dishes / dishes with public offers | 32 / 32 |
| Eligible public offers | 96 |
| Reviews | 245 |
| Accounts | 42 (existing accounts and passwords untouched; only new placeholder-hash accounts get `DEMO_PASSWORD`) |

| Market | NT$1–99 | NT$100–199 | NT$200–300 |
|---|---:|---:|---:|
| Tunghai | 17 | 9 | 5 |
| Fengjia | 19 | 8 | 5 |
| Yizhong | 22 | 6 | 5 |

Boundary prices present among eligible offers: NT$99 (1), NT$100 (4), NT$199 (2), NT$200 (3), NT$300 (2). Range NT$30–300.

Exclusion fixtures (never public): one pending, one rejected and one suspended stall (owned by a separate fixture owner, with status history), a draft Gua Bao, an archived Scallion Pancake and a sold-out Lemon Aiyu Jelly. Overall listing states in the dev DB: 99 published and available, 2 published but sold out, 2 drafts, 1 archived.

Stalls added by the expansion are admin-managed (no owner); legacy stalls are never assigned to the demo owner.

## 4. Media completeness (U2-03)

From `npm run media:audit -- --http http://localhost:5173` (full output: `MEDIA_AUDIT.md`; provenance: `MEDIA_SOURCES.csv`):

| Public listings | Owner photo | Reference photo | Placeholder | Coverage |
|---:|---:|---:|---:|---:|
| 96 | 1 | 79 | 16 | 80 / 96 (83.3 %) |

108 image files and URLs checked, 0 missing or broken. 26 of the 31 seeded dishes have a curated reference photo. **Not complete:** the 16 placeholder listings belong to five dishes with no accurate licence-compatible photo found — Torched Beef Cubes (5), Brown Sugar Pearl Milk (4), Fried Shrimp Rolls (3), Passion Fruit Green Tea (3), Taiwanese Pickled Cabbage (1). No photo of a different food was substituted.
