# Upgrade checklist (R1–R10)

> Update 2 later replaced the green palette, removed the Credits page and renamed "Store owner" to "Stall Owner"; see [UPDATE_2_CHECKLIST.md](UPDATE_2_CHECKLIST.md). This file is kept as the record of the upgrade.

Status of each required change from the upgrade brief, where it lives, and the evidence. "Checked" means it was actually run on 9 December 2026 (Windows 11, Node 20.19.6, MariaDB 10.4 from XAMPP, Vite dev server, in-app browser and Playwright with installed Chrome). Nothing here was deployed.

Legend: ✅ done and checked · ⚠️ done with a noted limit · ❌ not done

## R1. Neutral-and-green light/dark tokens ✅

- **Where:** `apps/web/src/styles.css` (`--tnb-*` variables for `:root` and `[data-theme='dark']`, mapped to Tailwind tokens `canvas`, `surface`, `raised`, `fg`, `muted`, `line`, `accent`, `accent-soft`, `on-accent`, `danger`, `warning`, `star`). Shared classes: `btn-*`, `chip-*`, `card`, `input`, `overlay`, `sheet-bottom`, `dialog-center`, `photo-placeholder`.
- **Evidence:** public pages, plan, account, owner and admin pages were viewed in both themes at 1440 px, and light and dark were spot-checked at 360/390 px. Photos keep their natural colours (no filter on `img`).
- **Limit:** contrast pairs were chosen for WCAG AA by value; no automated contrast audit (axe/Lighthouse) was run.

## R2. Test accounts for each role ✅

- **Where:** `apps/api/src/scripts/db-reset.ts` (`ROLE_ACCOUNTS`), `.env.example` (`DEMO_USER_PASSWORD`, `DEMO_OWNER_PASSWORD`, `DEMO_ADMIN_PASSWORD`), credentials written to `.local/TEST-ACCOUNTS.md` (ignored by Git).
- **Accounts:** `user@taichungnightbites.test`, `owner@taichungnightbites.test`, `admin@taichungnightbites.test`.
- **Evidence:** each signed in during browser checks and landed in the right place (`/`, `/owner`, `/admin`). `db:reset` refuses `NODE_ENV=production` and database names that do not end in `_dev`/`_test`. Starting the server never seeds.

## R3. Theme toggle ✅

- **Where:** `apps/web/src/lib/theme.tsx` (`ThemeToggle`, `aria-pressed`, label "Dark theme"), `apps/web/public/theme-init.js` (runs in `<head>` before React, so no flash), `localStorage` key `tnb-theme`. Placed beside the role badge in `components/Layout.tsx`.
- **Evidence:** the toggle persists across reload; with no saved choice the site follows the device's dark setting (checked by emulating `prefers-color-scheme: dark`). The Playwright test "theme choice persists and is applied before the app loads" records the theme at the moment `<body>` is created. Colour transition is 180 ms and is skipped under reduced motion.

## R4. Store-owner role ✅

- **Where:** API `apps/api/src/routes/owner.ts`, `routes/admin.ts` (applications, decisions, invitations), `auth.ts` (`requireRole`). Web `pages/owner/OwnerApp.tsx` (Overview, My stalls, Applications, Menu, Photos), `pages/admin/AdminApp.tsx` (Applications, Admin invites), `pages/Account.tsx` (account type on register and sign-in, admin invite code, "Continue as guest").
- **Lifecycle:** draft → pending → approved / rejected (reason required) → resubmit; approved → suspended (reason required) → restored. Every change is written to `Stall_Status_History`.
- **Evidence:** API tests "runs the application lifecycle with history, approving stalls independently", "sees only their own stalls; another owner's look missing", "cannot review their own stall", "never accepts a role field from the client", "requires a valid, single-use invitation code". In the browser: owner overview, menu by category, photos; admin applications list, and a reject with no reason refused with "Give the owner a reason." (nothing submitted, so the seeded application stays pending).

## R5. Drink category, dish art, and owner photos ✅

- **Where:** migration `002` moves beverages to `drink`; `components/DishArt.tsx` (cartoons, homepage only); `components/Photo.tsx` (`ListingPhoto`, "Photo coming soon", `Gallery` with lightbox); API `apps/api/src/media.ts` (byte-signature check, sharp re-encode, metadata stripped, 5 MB, ≥200 px, 8 per item) and `routes/media.ts` (`/api/media/:key`, private unless the listing is public or you own it). Owner photo page: drag-and-drop, real upload progress, Cancel upload, Try again (keeps the chosen photo and description), reorder by buttons, cover = first, alt text, replace, delete.
- **Evidence:** API tests "re-encodes, stores, and serves a public photo", "rejects files that are not real photos", "keeps photos of hidden listings private", "deletes the stored files with the photo", "limits a listing to 8 photos". Browser: upload, set cover, public gallery and lightbox, delete; dropped photo uploaded with progress; a corrupt file showed the server's error with Try again and left the existing cover untouched; cancelling an upload rejected cleanly and saved nothing. The uploads folder was empty afterwards.
- **Limit:** local uploads finish in milliseconds, so the Cancel button was exercised through the same upload function rather than by clicking it mid-upload.

## R6. Supplied market photos ✅

- **Where:** `apps/web/public/images/markets/` and `content/assets.ts`, used on Home, Markets and Credits.
- **Evidence:** each market shows its assigned photo on Home, the market list and detail, and Credits ("Photo supplied by the site owner").

## R7. Budget Cart ✅

- **Where:** API `routes/cart.ts` (row lock on the cart, `version` counter, budget re-checked inside the transaction). Web `lib/cart.tsx`, `components/AddToPlan.tsx`, `pages/Plan.tsx` (sticky summary on desktop, bottom bar and sheet on mobile).
- **Evidence:** API test "follows the required arithmetic: 200 -> 80 -> 30 -> 0, remove 50 -> 50", plus over-budget refusal, quantity 1–20, client prices rejected, another user's plan refused, price change needs acknowledging, sold-out/unlisted lines flagged, and "stays within budget when many adds arrive at once". Playwright "snack plan keeps the budget arithmetic from the brief" repeats 200 → 80 → 30 → 0 → remove 50 → 50 in the browser on desktop and mobile.

## R8. Guests browse only ✅

- **Where:** `components/AuthPrompt.tsx` ("Sign in to build your snack plan." / "Sign in to share your review." with Sign in, Create account, Keep browsing), `lib/auth.tsx` pending action in `sessionStorage`, server `requireAuth` on cart and review routes.
- **Evidence:** API test "blocks the cart and reviews on the server". Playwright: the guest review prompt, the guest plan prompt sends you to `/signin?next=%2Fmenu-items%2F29`, and register-from-review returns you to the review form. Browser: after signing in, an "Add to plan" started as a guest finished and showed "NT$150 left of your NT$200 budget".

## R9. Footer, copy, addresses, credits ✅ / ⚠️

- **Where:** `components/Layout.tsx` (footer), `content/site.ts` (`BRAND_LINE`, `MARKET_ADDRESSES`, `directionsUrl`, preview contacts), `pages/Credits.tsx`, migration `002` (addresses, Tunghai moved to Longjing District).
- **Evidence:** the footer shows each market with English and Chinese address and a Google Maps Directions link; contacts are plain text with "Preview contact details — not in service yet." (no `mailto:`/`tel:` links); no student or final-project copy on public pages; Credits lists photo sources, dish-art origin, sample-data note and software.
- **Limit:** the addresses come from the brief, which cites Taichung tourism pages checked on 9 December 2026. They were not re-checked independently for this change (see `SOURCES.md`).

## R10. Top-rated bites ✅

- **Where:** API `GET /api/markets/:id/top-bites` in `routes/public.ts` (minimum 3 reviews, public data only, rank with ties), web `pages/Home.tsx` (`TopRatedBites`, up to 6, tie note at the cutoff, "See all", "More to explore"), `pages/Markets.tsx`. The original first-place query (`/top-dishes`, query A) is unchanged.
- **Evidence:** API tests "ranks every qualifying dish with ties sharing a rank" and "lists dishes below the review threshold separately"; existing query A tests still keep all first-place ties. Seed data has 9 qualifying dishes in each market (minimum required: 6).

## Acceptance checks (brief §13)

| # | Check | Status |
|---|---|---|
| 1 | All routes use the new tokens; both themes legible and persist | ✅ (visual check, no automated contrast audit) |
| 2 | Role accounts sign in and land correctly; selector cannot elevate | ✅ |
| 3 | Continue as guest; prompts; unauthenticated API requests fail | ✅ |
| 4 | Submit → hidden until approved; reject with reason and resubmit; suspend removes public access and cart eligibility | ✅ (API tests) |
| 5 | Approving one stall does not approve another; owners cannot touch others' items by ID | ✅ (API tests) |
| 6 | Owner creates a Drink, edits, uploads, reorders, publishes, sees it publicly | ✅ (API tests + browser for photos and publish) |
| 7 | Photos persist; failed uploads keep data; private media not public | ✅ (files on disk; restart persistence follows from disk storage but a server restart was not separately tested) |
| 8 | Bubble Milk Tea art and Drink category; cartoons only on Home; honest fallbacks | ✅ |
| 9 | Market photos, addresses, directions links | ✅ / ⚠️ addresses taken from the brief |
| 10 | 200 → 80 → 30 → 0, remove 50 → 50 | ✅ (API test and Playwright) |
| 11 | No overspend on quantity, double clicks or concurrent writes; invalid input rejected | ✅ (API tests) |
| 12 | Cart survives refresh and re-login, stays private, handles price changes and unavailable items | ✅ |
| 13 | No student copy; contacts not presented as working; credits accurate | ✅ |
| 14 | Top-rated threshold and aggregation; first-place ties kept; no price fan-out | ✅ |
| 15 | Mobile, keyboard, reduced motion, validation, slow uploads, no affordable results, API errors | ⚠️ No horizontal overflow at 360/390/768/1024/1440 on public, plan, owner and admin pages; reduced motion covered by Playwright. Keyboard checked by hand on the main flows only. Slow uploads not simulated. |
| 16 | Browse/search/compare/review still work; build passes; migrations keep old records | ✅ (Playwright journeys, build, API test "keeps every old row and marks old listings public") |

## Remaining issues

- No Lighthouse or axe audit was run.
- GitHub Actions has not run this change (nothing has been pushed).
- Not tested on MySQL 8.4 in this session (MariaDB 10.4 only).
- The main JS bundle is about 600 kB before gzip; owner and admin areas are already split out. Further splitting is optional.
