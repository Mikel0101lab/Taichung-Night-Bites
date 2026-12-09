# Demo script (about 5 minutes)

Run `npm run db:reset` first so the data is exactly as described below. All demo accounts use the password from `DEMO_PASSWORD` in your `.env` (the example value is `NightBites!2026`).

| Account | Email | Role |
|---|---|---|
| Admin | `admin@nightbites.test` | admin |
| Mei | `mei@nightbites.test` | user |
| Retired | `retired@nightbites.test` | inactive (sign-in is refused) |

## 1. The data model (1 min)
Open **Markets → Fengjia**. Market → stalls → menu items. Open any dish, e.g. **Oyster Omelette**: the same dish is sold by several stalls at different prices, each with its own reviews. That is why `Menu_Item` exists.

## 2. Query A: top-rated dish per market (1 min)
On each market page, see **"Top-rated dishes in this market · minimum 3 reviews"**:
- Tunghai: Bubble Milk Tea **and** Popcorn Chicken (tie at 4.5)
- Fengjia: Oyster Omelette (4.6)
- Yizhong: a three-way tie at 4.0

Point out that ties are kept and that dishes with fewer than 3 reviews are not ranked.

## 3. Query B: no peanuts at Fengjia (1 min)
On the Fengjia page, see the "No peanuts listed" section, or go to **Explore → Market: Fengjia → No peanuts listed**. Grilled Corn and Torched Beef Cubes have no recorded ingredients, so they show **"Ingredients unknown"** and are left out. Unknown is not the same as safe.

## 4. Query C: budget (1 min)
On **Explore**, set a budget (e.g. NT$40–80). Each result shows the average price and how many listings were averaged. Prices are averaged per listing, not per review.

## 5. Accounts and rules (1 min)
- Sign in as Mei, open a menu item, and post a review. Try submitting with no rating to show the validation error. After posting, the page shows "Edit your review", because each user can review a menu item only once (UNIQUE constraint).
- Sign in as Admin → **Admin**. Try deleting a menu item that has reviews: it is blocked with an explanation (RESTRICT foreign keys). Deactivate a user instead of deleting them.
- Try signing in as `retired@nightbites.test`: it is refused.

Run `npm run db:reset` afterwards to restore the demo data.
