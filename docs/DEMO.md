# Demo script (about 8 minutes)

Run `npm run db:reset` first so the data matches this script, then `npm run dev` and open http://localhost:5173.

## Accounts

The three role accounts and their passwords are listed in `.local/TEST-ACCOUNTS.md`, which `db:reset` writes and Git ignores. Every other seeded account uses `DEMO_PASSWORD` from your `.env`.

| Role | Email | Starts with |
|---|---|---|
| User | `user@taichungnightbites.test` | An empty snack plan |
| Store owner | `owner@taichungnightbites.test` | One approved stall plus one pending application |
| Admin | `admin@taichungnightbites.test` | Can review and decide the pending application |
| Other users | `mei@nightbites.test`, `jun@nightbites.test`, … (see `database/seed.sql`) | Seeded reviews |
| Deactivated | `retired@nightbites.test` | Sign-in is refused |

## 1. Browse as a guest (1 min)

- Home: pick a market in the tabs. **Top-rated bites** shows up to 6 dishes with at least 3 reviews, with dish cartoons (homepage only).
- Use the theme button beside the role badge. Reload: the choice stays.
- Open a menu item and click **Add to plan** or **Write a review**. A prompt asks you to sign in, with **Keep browsing** to carry on.

## 2. Query A: first place in each market, ties kept (1 min)

`/api/top-dishes` (the "Top dish" badge) still returns every first-place dish:

- Fengjia: Oyster Omelette (4.6)
- Tunghai: Bubble Milk Tea **and** Popcorn Chicken (tie at 4.5)
- Yizhong: Brown Sugar Pearl Milk **and** Pepper Bun (tie at 4.5)

Dishes with fewer than 3 reviews are not ranked; they appear under **More to explore**.

## 3. Queries B and C (1 min)

- **No peanuts at Fengjia:** Explore → Market: Fengjia → No peanuts listed. Grilled Corn and Torched Beef Cubes have no recorded ingredients, so they show "Ingredients unknown" and are left out.
- **Budget:** set a price range on Explore. Averages are per listing, not per review.

## 4. Snack plan (1.5 min)

Sign in as the User account from the prompt: you return to the same item and the plan asks for a budget.

- Budget NT$200. Add Braised Pork Noodles (NT$120) → NT$80 left; Pepper Bun (NT$50) → NT$30 left; Taiwanese Pickled Cabbage (NT$30) → NT$0 left.
- Try adding anything else: the server refuses ("no budget left").
- On **Snack plan**, remove the Pepper Bun → NT$50 left. Suggestions show dishes that still fit.
- Resize to a phone width: the summary becomes a bottom bar that opens a sheet.

## 5. Store owner (1.5 min)

Sign in as the Store owner account (choose **Store owner** on the sign-in page; choosing the wrong type explains the mismatch).

- **Overview:** stall status, listings, recent reviews.
- **Applications:** the pending stall waits for an admin; its history shows each step.
- **Menu:** listings grouped by Snack / Side dish / Main course / Drink; publish, unpublish, mark sold out.
- **Photos:** drop a JPEG/PNG/WebP onto the drop zone, watch the progress bar, then reorder (the first photo is the cover). The public item page shows the gallery and lightbox. A listing without photos shows "Photo coming soon".

## 6. Admin (1.5 min)

Sign in as the Admin account.

- The dashboard banner shows pending applications. Open **Applications** → the pending stall. Rejecting needs a reason; approving makes it public.
- **Admin invites:** create a single-use code (shown once). A new admin signs up with it.
- Deleting a menu item that has reviews is blocked (RESTRICT foreign keys). Deactivate users instead of deleting them.

Run `npm run db:reset` afterwards to restore the demo data.
