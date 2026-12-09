# Progress

Last updated 9 December 2026. **Update 2 (U2-01 … U2-09) is the current work: see [UPDATE_2_PROGRESS.md](UPDATE_2_PROGRESS.md) for status and the next task.** This file records the earlier upgrade; parts of it (green palette, Credits page, "Store owner") were replaced by Update 2. The upgrade brief's R1–R10 checklist is in [UPGRADE_CHECKLIST.md](UPGRADE_CHECKLIST.md).

## What changed in the upgrade

- **Design:** new neutral-and-green tokens with light and dark themes, a persistent theme toggle with no flash on load, DM Sans throughout, and a cleaner header with a role badge.
- **Roles:** User, Store owner and Admin. Account type is chosen at sign-up and sign-in, but the server decides the role. Admin sign-up needs a single-use invite code. Guests can browse but not review or plan.
- **Store owners:** stall applications with an approval lifecycle and history, menu management by category (Snack, Side dish, Main course, Drink), and photo uploads with progress, cancel, retry, reordering and alt text.
- **Admins:** application review with required reasons for reject and suspend, invite codes, and owner assignment for stalls.
- **Budget Cart ("Snack plan"):** saved on the server, with budget enforced inside a database transaction, price-change acknowledgement, and sold-out handling.
- **Content:** the supplied market photos, corrected market addresses with Directions links, a professional footer with clearly marked preview contacts, a Credits page, and "Top-rated bites" on the homepage.
- **Database:** additive migrations `001_owner_cart_media.sql` and `002_market_addresses_and_dish_art.sql`, applied with `npm run db:migrate` (keeps data) or `npm run db:reset` (dev/test only).

## Complete

- Every item in R1–R10 is implemented. The API typecheck, web typecheck and production build pass. The API tests (51) and web unit tests (6) pass, and so do the Playwright journeys (18: 9 tests × desktop and mobile).
- Browser checks at 360, 390, 768, 1024 and 1440 px in light and dark themes. No page tested scrolls sideways.

## Blocked / not verified

- GitHub Actions has not run on this change because nothing has been pushed yet.
- Not run against MySQL 8.4 in this session (MariaDB 10.4 from XAMPP only).
- No Lighthouse or axe audit was run.
- Market addresses come from the brief, not an independent check.

## Next concrete action

1. Review the change, then commit and push `main`, and confirm the CI workflow passes on MySQL 8.4.
2. Run an axe or Lighthouse pass on Home, Plan, an item page, and the owner photo page.
3. Before any public deployment: set real contact details in the environment, use persistent storage for `UPLOAD_DIR`, and never run `db:reset` or use the demo accounts there (see `DEPLOYMENT.md`).
