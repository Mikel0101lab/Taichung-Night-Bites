# Update 3 checklist (motion, polish and redesign)

Status on 12 December 2026, after the teammate's GitHub update `66a8515` (Home, Food and Price Comparison rounds 1 and 2). ✅ done and checked in the browser · ⚠️ done with a stated gap · ⏳ waiting for a decision. The test runs are in [QA.md](QA.md) ("Update 3 run": typecheck, 77 API tests, 37 web tests, the production build and 118 browser tests all pass); how things move is in [DESIGN.md](DESIGN.md) (Components and Motion). The latest runs are QA.md's "Follow-up: the stall photos, the Top 10 panel and the budget filters", "Follow-up: the Food page "Sort by" box" and "Follow-up: the Admin › Users role box": 82 API tests, 37 web tests, the build and all browser tests pass, and the media audit finds 0 problems. Nothing is committed, pushed or deployed yet.

| # | Feedback point | Status |
|---|---|---|
| A1 | Admin panel glitching; add animations | ✅ |
| A2 | Food: menus fall in one by one when the category changes | ✅ |
| A3 | Markets a little bigger on hover | ✅ |
| A4 | Smoother switching between Home, Food and Price Comparison | ✅ |
| A5 | Better rating and review section | ✅ |
| A6 | Home search suggestions; animated market picker | ✅ |
| A7 | Animated pickers: Compare, budget, Admin menu items, review moderation, invites | ✅ |
| A8 | Editing a review glitches; Account page bland | ✅ |
| A9 | Stall Owner Overview ↔ Photos not smooth | ✅ |
| B1 | Overlapping text on Home | ✅ |
| B2 | Overlapping or double pictures of the real food | ✅ |
| B3 | Selection boxes still stiff | ✅ |
| B4 | Missing food pictures | ⚠️ every dish has a cartoon; 5 dishes have no main photo (2 of them have photos on some stall cards) |
| B5 | Cartoon thumbnail and stall cards (User, Owner, Admin) | ✅ |
| B6 | Shopping cart animation stiff | ✅ |
| B7 | Stall design | ✅ |
| B8 | Ingredient buttons odd | ✅ |
| C1 | Redesign sign-in and create account | ✅ |

## A1 Admin panel ✅

- **Cause:** `<main key={pathname}>` rebuilt the whole area (side nav included) on every section click, refetched everything, showed a skeleton of the wrong height and jumped to the top.
- **Fix:** `components/Layout.tsx` keys `<main>` by area (all `/admin/*` share one), so the side nav stays mounted; `controls/TabNav.tsx` slides its pill; `lib/apiCache.ts` shows a section's last data at once while it refreshes; skeletons keep the final height. Edit forms open in side sheets (`panel.tsx` `EditSheet`) instead of pushing tables down, busy state is per row, rows enter, change and leave with motion.
- **Also fixed on the way:** success messages that never showed after Create, the wrong nav item highlighted for Applications, an empty last page after deleting a review, the role select snapping back, "Revoke" using delete wording, a missing focus ring on radio chips.

## A2 Food cascade ✅

`pages/Explore.tsx` and `styles.css` (`cascade-in`, `.cascade-waiting`): on a category, market, price or page change the old cards dip and fade, the new ones fall in 40 ms apart with a slight bounce (whole wave under 0.5 s), the count rolls and the grid keeps its height.

## A3 Market hover ✅ (my opinion: yes, a little)

Grows to 1.03 with a 6 px lift and a deeper shadow, the photo zooms to 1.08 inside its frame, the arrow slides and the other market cards dim (a spotlight). More than about 1.04 crowded the neighbours and blurred the text. Phones get a 0.98 press. Home "Three night markets" and the Food market cards.

## A4 Page switching ✅

Data router with View Transitions (`main.tsx`, `components/AppLink.tsx`, `lib/pageTransition.ts`): the page fades and slides in the direction of the nav order, the header stays still, a page's code and data preload on hover so the page arrives with content (no skeleton flash), filters never jump to the top, Back restores the scroll position. Opening a dish from its poster card flies the poster into the dish page. The detail, plan and account pages load on demand like Price Comparison (`lib/routeChunks.ts`), which keeps the first download under 600 kB.

## A5 Reviews and ratings ✅

`pages/MenuItemDetail.tsx`: a rating scoreboard (big average that stamps down, a verdict word, distribution bars that grow in), review cards with an initials avatar, relative date ("2 weeks ago", full date on hover) and a rating word; your own review is highlighted; an empty wall shows the dish's cartoon.

## A6 Home search and market picker ✅

`controls/Combobox.tsx` suggests dishes after one or two letters (poster, category, "from NT$", matching stall), shows "Popular tonight" when empty, works with ↑ ↓ Enter Esc. "All markets" is now the animated `Dropdown` with market photos. The search box no longer shrinks to 85 px at 1024 px (it has its own row).

## A7 Animated pickers ✅

Price Comparison dropdowns stagger their options and pop the check; "Dishes within your budget" is a two-handle slider with presets and a sliding market control, with live results (`compare/BudgetFinder.tsx`). Admin menu items filter, review moderation and invites use segmented controls, chips and live counts; a new invite code flips in and Copy turns into "✓ Copied".

Follow-up (12 December 2026, your screenshot of the snack plan): "All bites within your budget" on the snack plan page still used the browser's plain lists. It now uses the site's animated pickers in one filter box: Market with the market photos, Category with the category pictures, and Sort with an icon for each order. The results fall in card by card like the Food page and dip while the next set loads. A "Clear filters" button appears once a filter is on, and the empty state got a picture. Bites without a photo show their dish cartoon instead of an empty camera box. Two columns of filters beside "Your budget", one column on phones.

## A8 Review editing and Account ✅ (my opinion: yes, it was bland)

- **Glitch:** editing from Account navigated to another page and back. It now opens the shared `ReviewForm` in a side panel on the Account page itself; the item page swaps view and form in place.
- **Account:** the "Night Market Passport": avatar, nickname, role, member since; stats (reviews, average stars you give, markets visited); three market stamps that ink when you review something there; tabs My reviews · Snack plan · Profile with a sliding pill (the tab is kept in the address, `?tab=`).

## A9 Stall Owner switching ✅

Same area key and `TabNav` as Admin; Menu and Photos no longer load in a three-step cascade; status chips and a chosen photo pop into place; the stall editor shows a live "Preview your stall".

## B1 Overlapping text ✅

Home search on its own full-width row; "Top at …" chips wrap or shorten; the "Crispy / Peppery" tags appear only once the chicken photo has loaded; the dish page summary numbers have room (no more "NT$216.7NT$200").

Follow-up (12 December 2026, your screenshot of Gua Bao): the Top Rated Dishes hover panel cut its description mid-line, cut the last ingredient chip and sat over the next card with that card's name showing below. Now the panel is exactly the size of the next card's picture, so it never reaches that card's name. Anything that doesn't fit is left out whole, never cut: the order is the description, the ingredients, then "Sold by …". On narrow cards the panel drops its repeated dish name first. The link now reads "Dish page" (screen readers still hear "Open the dish page for Gua Bao"), so both links fit on one line. Checked at 1024, 1280, 1440 and 1920 px.

## B2 Double pictures ✅

- **Done:** a stall card or row never repeats the dish's reference photo (stall photo, otherwise its painted stall banner); the dish header shows the reference photo once with its cartoon sticker.
- **Done (follow-up request, "a different beef noodle photo for each stall"):** each stall's listing can now have its own reference photo (new table `Menu_Item_Reference_Photo`, migration `008_listing_reference_photos.sql`). Order: the owner's own upload → that listing's reference photo → the dish's reference photo → cartoon. The listing photo is still labelled "Reference photo" (an example of the dish, not that stall's serving); small pictures that used to hide that label (phone stall rows, snack plan lines, stall menu rows, Account's review list) now show a short "Ref. photo" tag, so a borrowed photo never passes as the stall's own. It is ignored if the owner changes the listing to another dish. The photo pipeline (`tools/dish-photos/fetch.py`, `build.mjs`) takes a `listing_photos` list in the manifest and only downloads photos the site does not have yet. Tests: `apps/api/test/listing-photos.test.ts` (5).
- **Done after your OK (12 December 2026):** 79 openly licensed photos from Wikimedia Commons (about 24 MB of originals, converted to 158 WebP files, 11.1 MB):
  - 74 stall photos, one for each listing where a suitable photo exists. For example, the three beef noodle stalls now show three different bowls.
  - New main photos with one serving for Fried Chicken Cutlet, Scallion Pancake, Gua Bao and Spicy Hot Pot.
  - A first main photo for Fried Shrimp Rolls.
  - The Winter Melon Tea photo is removed (it showed a coffee-chain cup), so that dish shows its cartoon.
  - The 10 old WebP files of the replaced and removed photos were deleted (0.9 MB; they stay in git history).
  - Every credit, licence and source page is in [MEDIA_SOURCES.csv](MEDIA_SOURCES.csv), and the item page caption shows the stall photo's own credit. `npm run media:audit` checks every file: [MEDIA_AUDIT.md](MEDIA_AUDIT.md) (74 stall photos, 9 listings on the dish photo, 1 owner photo, 12 with no photo; 0 problems).

## B3 Stiff selections ✅

Category icons pop and their check slides; market cards spotlight; the Home market box, ingredient pills, budget finder and the sign-in account types all animate. In the sliding controls the (invisible) radio button now covers the whole option, so a tap anywhere on it counts, also on touch screens.

Follow-up (12 December 2026, your screenshot of the Food page): "Sort by" on Food was still the browser's plain list. It now uses the site's animated picker:
- a pill that matches the search and price fields beside it, with a round icon for the chosen order;
- a list that opens from the box's right edge, with an icon for each order, the choices sliding in one after another and a check on the current one;
- short names on the closed box for the two price orders ("Lowest price", "Highest price"), so nothing is cut off; the list keeps the full names.

It works with the keyboard as before (arrows, Home/End, Enter, Escape, typing a letter).

Follow-up (13 December 2026, after your OK): the role box in Admin › Users was the last plain list on the site. It now uses the same animated picker, so no plain list is left:
- a pill with the role's icon from the sign-in page in its own colour (User plain, Stall Owner amber, Admin chili), the same width on every row so the column lines up;
- a list with one line under each role saying what it can do ("Plans snacks and writes reviews", "Manages stalls and menus", "Full access to this admin area");
- the list floats over the page, so the table that scrolls sideways can't cut it off. It opens upwards near the bottom of the window, follows the box when the table scrolls, and closes if the box scrolls away;
- while a change saves, a ring turns around the icon and the box stays focused; the new icon pops in, the row glows and a toast confirms, as before.

On the way, the table itself got easier to read. Name, nickname and email now share one "Account" column with an initials avatar and a "You" tag on your own row. Emails used to wrap one or two letters per line, and the table was a little too wide, so the sticky Deactivate column covered the "Active" chips. Rows are now about half as tall and the table fits.

## B4 Missing pictures ⚠️

- **Done:** migration `database/migrations/007_dish_poster_keys.sql` points the 9 dishes that showed an empty dashed frame at their cartoons; a dish without its own cartoon shows its category emblem as a proper picture. Every dish now has a picture.
- **Done:** Fried Shrimp Rolls has its first real photo. Torched Beef Cubes (one stall) and Passion Fruit Green Tea (two stalls) have photos on those stalls' cards; their dish headers keep the cartoon.
- **Open:** no unbranded, openly licensed photo that shows the right food was found for Brown Sugar Pearl Milk, Taiwanese Pickled Cabbage or Winter Melon Tea, or for the dish header of Torched Beef Cubes and Passion Fruit Green Tea. They keep their cartoons. Google and Pinterest images were not used (they almost always belong to someone; see DESIGN.md › Images). Your own photos are welcome.

## B5 Cartoon thumbnails and stall cards ✅

`DishThumb` (photo with a round cartoon sticker, or the cartoon alone) on the dish page, Price Comparison, the owner menu, Account and the plan; the dish page's "Where to get it" table became stall cards; the owner's catalog picker shows cartoons, a pinned "Selected" summary and the other stalls that sell the dish; admin pickers show cartoons.

## B6 Cart animation ✅

A 64 px picture flies along an arc into the basket (0.64 s), the basket catches it with a bounce and wiggle, "+1" floats up, the badge number rolls when it lands, the button turns into "✓ Added" with a ring, and the toast shows the dish picture.

## B7 Stall design ✅

The "stall front" (`components/StallFront.tsx`, `pages/StallDetail.tsx`): an awning in the stall's own colour that unrolls, a hanging sign, market, location and Directions; a facts row (prices, rating, items, market hours); a "Signature bite" spotlight; the menu as a board grouped by category with a sliding filter and paper-tag prices.

## B8 Ingredient buttons ✅

Oyster, shrimp, squid, milk, sesame, soy sauce and wheat got their own icons; pills press and their ✕ pops; "More ingredients" opens smoothly; in Admin the ingredient form is aligned and Edit and Delete match.

## C1 Sign in and Create account ✅ (the "Night Market Admission Ticket")

`pages/Account.tsx` `AuthPage`, `lib/password.ts`: the night-market illustration with swaying lanterns; one ticket with a stub (Taichung Night Bites · Admission, the heading, "Admit one hungry visitor.", a Sign in | Create account switch with a sliding pill), a perforated tear line with punched notches, and the form. Switching keeps the same ticket and eases its height. Account type is three tokens with a sliding highlight. Create account has two steps (About you → Login details): the tear line fills as you go, the password gets a strength bar, and a server error (for example a taken nickname) brings back the step that holds the field. On success a "✓ Welcome, nickname" stamp lands on the ticket. Phones: the ticket full width under a band of the illustration.

## Master prompt: images and menu items (13 December 2026) ⚠️

The full report is [MASTER_PROMPT_REPORT.md](MASTER_PROMPT_REPORT.md).

- **Done (Task 2):** every dish page hero shows the dish's cartoon, large, with no photo, badge, sticker or credit (`DishHeroArt`). The Price Comparison summary shows the cartoon too.
- **Done (Task 3):** Indonesian Red Fried Rice has its own drawing (red-orange rice, fried egg, cucumber, tomato, shrimp crackers, a spoon, no chopsticks), linked by migration 009.
- **Partly done (Task 1):** placeholders on dish pages went from 23 to 6. 5 stalls now show their dish's own photo, which the hero no longer uses, and 12 stalls got new photos in two rounds after your OK (10 from Wikimedia Commons and 2 from Flickr; 6 trimmed to cut out a shop name or other food). 6 listings have no openly licensed photo that passed the checks: Brown Sugar Pearl Milk at all 4 stalls, Passion Fruit Green Tea at Fengjia Snow Ice and Winter Melon Tea at Yizhong Ice Lab. They keep the stall sign rather than reuse a photo; the stalls' own photos would fill them.
- **Done after your OK:** the two older stall photos with a shop's sign in the background (papaya milk at Fengjia Snow Ice, fried chicken cutlet at Wenhua Crispy Co.) are trimmed.
- **Waiting for you:** one more Flickr search found nothing for Brown Sugar Pearl Milk (4) or Winter Melon Tea at Yizhong Ice Lab; your own photos would fill them. For Passion Fruit Green Tea there is one possible close match (passion fruit *black* tea, CC BY 2.0), not downloaded.

