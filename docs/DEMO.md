# Demo script (about 10 minutes)

Run `npm run db:reset` first so the data matches this script (it loads `seed.sql`, the Update 2 demo expansion and the dish reference photos), then `npm run dev` and open http://localhost:5173. To add the expansion to a database you want to keep instead, run `npm run db:seed-demo` (dev/test databases only; safe to repeat).

## Update 2 in five minutes

1. **Switch theme.** Header sun/moon button: beige page and white cards become the warm dark palette; reload and the choice stays.
2. **Browse a photographed dish.** Explore → Mango Shaved Ice (or any card): the photo carries a "Reference photo" badge. Open a listing: the caption says it is not this stall's serving and gives the creator, licence and a Source link. A Stall Owner's own upload replaces it.
3. **Test NT$100 affordability.** Sign in as the User account, set the budget to NT$100 on Snack plan. "All bites within your budget" lists every eligible offer at NT$100 or less (62 in the expanded data, including ones with no reviews), paged 12 at a time. Add a NT$60 item: the list shrinks to what still fits; remove it and it comes back.
4. **Change comparison markets.** Compare Prices → Braised Pork Noodles. All markets: 2 stalls; Tunghai 1, Fengjia 0 (an empty, labelled result), Yizhong 1. The dish picker, the rows, the summary and the market chips always agree.
5. **Publish a matching owner listing and watch the count.** Keep the Compare page open in one window. In another, sign in as the Stall Owner account, open the approved stall's menu, search the catalog for "braised pork noodles", pick it (typing a near-duplicate such as "Braised-Pork Noodles" as a new dish is refused), set a price and **Publish**. Within about 10 seconds (the live refresh interval) the open Compare page shows 3 stalls without a reload. Archive the listing and the count drops back.

(The fixed 2 → 3 → 4 → 5 fixture from the brief runs in the test database: `apps/api/test/update2.test.ts`.)

## Accounts

The three role accounts and their passwords are listed in `.local/TEST-ACCOUNTS.md`, which `db:reset` writes and Git ignores. Every other seeded account uses `DEMO_PASSWORD` from your `.env`.

| Role | Email | Starts with |
|---|---|---|
| User | `user@taichungnightbites.test` | An empty snack plan |
| Stall Owner | `owner@taichungnightbites.test` | One approved stall plus one pending application |
| Admin | `admin@taichungnightbites.test` | Can review and decide the pending application |
| Other users | `mei@nightbites.test`, `jun@nightbites.test`, … (see `database/seed.sql` and `database/demo-expansion.sql`) | Seeded reviews |
| Deactivated | `retired@nightbites.test` | Sign-in is refused |

## 1. Browse as a guest (1 min)

- Home: the cartoon hero animates in once. Pick a market in the tabs. **Top-rated bites** shows up to 6 dishes with at least 3 reviews, with their photos.
- Use the theme button beside the role badge. Reload: the choice stays.
- Open a menu item and click **Add to plan** or **Write a review**. A prompt asks you to sign in, with **Keep browsing** to carry on.

## 2. Query A: first place in each market, ties kept (1 min)

`/api/top-dishes` (the "Top dish" badge) returns every first-place dish, ties included. With the Update 2 demo expansion loaded, first place is:

- Fengjia: Mango Shaved Ice (4.67 from 3 reviews)
- Tunghai: Torched Beef Cubes (4.75 from 4 reviews)
- Yizhong: Mango Shaved Ice (4.6 from 5 reviews)

The expanded reviews removed the ties the original seed had, so the tie rule is now shown by the automated test fixture (`apps/api/test/api.test.ts`: Dish A and Dish B share first place). Dishes with fewer than 3 reviews are not ranked; they appear under **More to explore**.

## 3. Queries B and C (1 min)

- **No peanuts at Fengjia:** Explore → Market: Fengjia → No peanuts listed. Grilled Corn and Torched Beef Cubes have no recorded ingredients, so they show "Ingredients unknown" and are left out.
- **Budget:** set a price range on Explore. Averages are per listing, not per review.

## 4. Snack plan (1.5 min)

Sign in as the User account from the prompt: you return to the same item and the plan asks for a budget.

- Budget NT$200. Add Braised Pork Noodles at Dormitory Bao House (NT$120) → NT$80 left; Pepper Bun at Bookbag Bites (NT$50) → NT$30 left; Taiwanese Pickled Cabbage (NT$30) → NT$0 left. Each add sends a small photo to the basket and the remaining amount tints briefly.
- Try adding anything else: the server refuses ("no budget left").
- On **Snack plan**, remove the Pepper Bun → NT$50 left. Suggestions show dishes that still fit.
- Resize to a phone width: the summary becomes a bottom bar that opens a sheet.

## 5. Stall Owner (1.5 min)

Sign in as the Stall Owner account (choose **Stall Owner** on the sign-in page; choosing the wrong type explains the mismatch).

- **Overview:** stall status, listings, recent reviews.
- **Applications:** the pending stall waits for an admin; its history shows each step.
- **Menu:** listings grouped by Snack / Side dish / Main course / Drink; publish, unpublish, mark sold out.
- **Photos:** drop a JPEG/PNG/WebP onto the drop zone, watch the progress bar, then reorder (the first photo is the cover). The public item page shows the gallery and lightbox, replacing the reference photo. A listing whose dish has no reference photo shows "Photo coming soon".

## 6. Admin (1.5 min)

Sign in as the Admin account.

- The dashboard banner shows pending applications. Open **Applications** → the pending stall. Rejecting needs a reason; approving makes it public.
- **Admin invites:** create a single-use code (shown once). A new admin signs up with it.
- Deleting a menu item that has reviews is blocked (RESTRICT foreign keys). Deactivate users instead of deleting them.

Run `npm run db:reset` afterwards to restore the demo data.
