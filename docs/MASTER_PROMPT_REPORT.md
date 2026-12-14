# Master prompt report: images and menu items (13 December 2026)

What the "Taichung Night Bites Master Prompt" asked for, what was done, how it was checked, and what is still open. Nothing is committed or pushed.

## Plan (as written before starting)

1. Write an audit of every dish × stall listing (placeholder, broken, the same photo twice) and run it for a "before" table.
2. Task 2: one shared hero component, so every dish page shows its cartoon, large, with no photo, badge, sticker or credit. Photo data stays in the database.
3. Stall cards show only a photo chosen for that listing (a flag from the API instead of comparing file names).
4. Task 3: draw Indonesian Red Fried Rice in the same kit as the other cartoons, link it with a migration, check every page that shows the dish.
5. Task 1: give each flagged listing a different, openly licensed photo of that dish. A dish's general photo, which the hero no longer shows, can be one stall's photo (no download). New photos: search Wikimedia Commons first, check each by eye, and ask before downloading. (Later, after "can you fill the rest": a second, wider search, this time including Flickr.)
6. Re-run the audit, the tests, the build and a page-by-page check (every dish page, Home and Food; desktop and phone; dark and light).

## Task 1: a real, different photo for every stall listing

Run it yourself: `npm run media:listings -- --http http://localhost:5173` (the full table of all 98 listings, with image, width, source, author, licence and flags, is in [LISTING_PHOTO_AUDIT.md](LISTING_PHOTO_AUDIT.md)).

| | Before | Now |
|---|---:|---:|
| Listings on dish pages ("Where to get it") | 98 | 98 |
| Placeholder (stall sign instead of a photo) | 23 | 6 |
| Broken image | 0 | 0 |
| Same photo twice within a dish (file, bytes or look) | 0 | 0 |
| Same photo used for another dish | 0 | 0 |

The 23 listings that were flagged:

| Dish | Stall | Market | Before | Now | Source | Author | Licence |
|---|---|---|---|---|---|---|---|
| Brown Sugar Pearl Milk | Midnight Tea Bar | Fengjia | stall sign (no photo) | stall sign: not done (see below) |  |  |  |
| Brown Sugar Pearl Milk | Hilltop Tea Cart | Tunghai | stall sign (no photo) | stall sign: not done (see below) |  |  |  |
| Brown Sugar Pearl Milk | Little Lantern Ice | Tunghai | stall sign (no photo) | stall sign: not done (see below) |  |  |  |
| Brown Sugar Pearl Milk | Sugar Pearl Corner | Yizhong Street | stall sign (no photo) | stall sign: not done (see below) |  |  |  |
| Bubble Milk Tea | Hilltop Tea Cart | Tunghai | stall sign (only the dish’s general photo) | bubble-milk-tea | https://commons.wikimedia.org/wiki/File:Pearl_Milk_Tea_in_Chun_Shui_Tang.jpg | Battlesnake1 | CC0 |
| Fried Chicken Cutlet | Wenhua Crispy Co. | Fengjia | stall sign (only the dish’s general photo) | fried-chicken-cutlet-pingxi | https://commons.wikimedia.org/wiki/File:Fried_chicken_steak_from_Pingxi_Sausage_Chicken_Steak_20150211.jpg | 姜明雄 | CC0 |
| Fried Chicken Cutlet | Wenhua Steak Cart | Fengjia | stall sign (only the dish’s general photo) | fried-chicken-cutlet-4 (new, trimmed) | https://commons.wikimedia.org/wiki/File:Simple_Chicken_Fillet_with_Rice_in_Guanshan_Township,_Taitung.jpg | JianEn Yu | CC BY 2.0 |
| Fried Chicken Cutlet | Moonlit Steak Griddle | Tunghai | stall sign (only the dish’s general photo) | fried-chicken-cutlet-3 (new) | https://commons.wikimedia.org/wiki/File:%E9%AB%98%E9%9B%84%E5%93%88%E7%91%AA%E6%98%9F-%E6%9E%97%E5%AA%BD%E5%AA%BD%E9%A6%99%E9%9B%9E%E6%8E%92_(4742860596).jpg | TACO Huang from Kaohsiung, Taiwan | CC BY-SA 2.0 |
| Fried Chicken Cutlet | Schoolgate Sausage Grill | Yizhong Street | stall sign (only the dish’s general photo) | fried-chicken-cutlet-5 (new, trimmed) | https://commons.wikimedia.org/wiki/File:San_Lok_Street_HOT-STAR_Large_Fried_Chicken_food_26-01-2026.jpg | LN9267 | CC BY-SA 4.0 |
| Fried Shrimp Rolls | Night Owl Omelettes | Fengjia | stall sign (only the dish’s general photo) | fried-shrimp-rolls | https://commons.wikimedia.org/wiki/File:%E3%80%90%E6%96%B0%E7%AB%B9%E7%BE%8E%E9%A3%9F%E3%80%91%E7%AC%AC%E4%B8%80%E7%A2%97%E6%BB%B7%E8%82%89%E9%A3%AF_(33472765661).jpg | fullfen666 | CC BY-SA 2.0 |
| Lemon Aiyu Jelly | Yizhong Ice Lab | Yizhong Street | stall sign (only the dish’s general photo) | lemon-aiyu-jelly | https://commons.wikimedia.org/wiki/File:Aiyu_jelly_by_brappy!_in_Taipei.jpg | brappy! from Taipei | CC BY-SA 2.0 |
| Papaya Milk | Fengjia Snow Ice | Fengjia | stall sign (only the dish’s general photo) | papaya-milk | https://commons.wikimedia.org/wiki/File:Food_%E6%9C%A8%E7%93%9C%E7%89%9B%E5%A5%B6,_%E5%93%88%E5%AF%86%E7%93%9C%E7%89%9B%E5%A5%B6,_%E5%85%89%E8%8F%AF%E6%9C%A8%E7%93%9C%E7%89%9B%E5%A5%B6%E5%A4%A7%E7%8E%8B,_%E5%85%89%E8%8F%AF%E5%A4%9C%E5%B8%82,_%E9%AB%98%E9%9B%84_(15747947605).jpg | bryan... from Taipei, Taiwan | CC BY-SA 2.0 |
| Papaya Milk | Little Lantern Ice | Tunghai | stall sign (only the dish’s general photo) | papaya-milk-3 (new) | https://www.flickr.com/photos/joyosity/14473091451/ | Joy | CC BY 2.0 |
| Papaya Milk | Yizhong Ice Lab | Yizhong Street | stall sign (only the dish’s general photo) | papaya-milk-4 (new) | https://www.flickr.com/photos/joyosity/14289875768/ | Joy | CC BY 2.0 |
| Passion Fruit Green Tea | Fengjia Snow Ice | Fengjia | stall sign (no photo) | stall sign: not done (see below) |  |  |  |
| Taiwanese Pickled Cabbage | Old Shop Stinky Tofu Stand | Yizhong Street | stall sign (no photo) | taiwanese-pickled-cabbage-2 (new, trimmed) | https://commons.wikimedia.org/wiki/File:2015-09-26_%E5%8F%B0%E6%9D%B1_(_%E5%A3%B9%E5%8A%A0%E5%A3%B9%E8%9B%8B%E9%A4%85_%E7%90%B5%E7%90%B6%E6%B9%96_%E6%B1%A0%E4%B8%8A%E8%B1%86%E7%9A%AE_%E8%87%AD%E8%B1%86%E8%85%90_%E6%99%A8%E9%9C%84_)_(21805881021).jpg | 中岑 范姜 from 台北, 台灣 | CC BY-SA 2.0 |
| Torched Beef Cubes | Fengjia Firegrill | Fengjia | stall sign (no photo) | torched-beef-cubes-3 (new) | https://commons.wikimedia.org/wiki/File:TW_%E5%8F%B0%E6%B9%BE_Taiwan_%E5%8F%B0%E5%8C%97_Taipei_%E8%A5%BF%E5%A0%A4%E7%89%9B%E6%8E%92_Tasty_Steak_Restaurant_March_2024_R12S_657.jpg | Ounfs Robmmy 238 | CC0 |
| Torched Beef Cubes | Wenhua Steak Cart | Fengjia | stall sign (no photo) | torched-beef-cubes-4 (new, trimmed) | https://commons.wikimedia.org/wiki/File:Pan-fried_Beef_Cube.jpg | Ceeseven | CC BY-SA 4.0 |
| Torched Beef Cubes | Moonlit Steak Griddle | Tunghai | stall sign (no photo) | torched-beef-cubes-5 (new, trimmed) | https://commons.wikimedia.org/wiki/File:%E3%83%97%E3%83%81%E3%83%8F%E3%82%A6%E3%82%B91500%E5%86%86%E3%82%B5%E3%82%A4%E3%82%B3%E3%83%AD%E3%82%B9%E3%83%86%E3%83%BC%E3%82%AD_-_panoramio.jpg | MNRNSD | CC BY-SA 3.0 |
| Torched Beef Cubes | Schoolgate Sausage Grill | Yizhong Street | stall sign (no photo) | torched-beef-cubes-6 (new) | https://commons.wikimedia.org/wiki/File:Beef_Saikoro_diced_beef17.jpg | Valenzuela400 | CC BY-SA 4.0 |
| Winter Melon Tea | Leaf & Pearl Tea House | Fengjia | stall sign (no photo) | winter-melon-tea-2 (new) | https://commons.wikimedia.org/wiki/File:White_Gourd_and_White_Gourd_Drink.JPG | 竹筍弟弟 | Copyrighted free use |
| Winter Melon Tea | Hilltop Tea Cart | Tunghai | stall sign (no photo) | winter-melon-tea-3 (new, trimmed) | https://commons.wikimedia.org/wiki/File:Winter_melon_punch_(traditional_wax_gourd_drink).jpg | Fumikas Sagisavas | CC0 |
| Winter Melon Tea | Yizhong Ice Lab | Yizhong Street | stall sign (no photo) | stall sign: not done (see below) |  |  |  |

"(new)" marks the 12 photos downloaded with your OK, in two rounds: 3 from Wikimedia Commons (1.06 MB), then 9 more (7 from Wikimedia Commons and 2 from Flickr, 3.53 MB). Each was checked by eye and stored as WebP at 480 and 1200 px (never enlarged, so a small or trimmed photo keeps its own width). "trimmed" marks the six that were cropped to cut out a shop name, a printed logo or another food; the beef cubes photo at Fengjia Firegrill only had a date stamp trimmed off. The exact trim of each is in [MEDIA_SOURCES.csv](MEDIA_SOURCES.csv). The five fixed rows without "(new)" use their dish's own photo, which the hero no longer shows, so they needed no download. The remaining 75 listings already had their own photo and were kept as they were.

### Not done yet, and why

- **6 listings have no photo that passed the checks**: Brown Sugar Pearl Milk 4 (Midnight Tea Bar, Hilltop Tea Cart, Little Lantern Ice, Sugar Pearl Corner), Passion Fruit Green Tea 1 (Fengjia Snow Ice) and Winter Melon Tea 1 (Yizhong Ice Lab). Per the prompt, no photo was reused to fill them; their cards keep the stall sign. A photo the stall owners take themselves would fill them (an owner upload always wins).
- Fixed after the second round: two older photos, which were already on the site before the master prompt and became stall photos in the first round, had a shop's sign in the background (a shop name on the wall behind the papaya milk at Fengjia Snow Ice; paper signs, a QR code and a Facebook notice around the fried chicken cutlet at Wenhua Crispy Co.). With your OK both were downloaded again from Wikimedia Commons (562 KB) and trimmed (`crop` in the manifest's `photos`; `fetch.py --only=…` downloads named photos again). Both are also their dish's own photo, so the trim applies wherever that photo is shown.
- One more search for the last 6, after your question (Flickr, Creative Commons licences only; "brown sugar boba", "brown sugar milk", "brown sugar bubble tea", "黑糖", "黑糖珍珠鮮奶", "珍珠鮮奶", "boba milk", "passion fruit tea", "passion fruit green tea", "passionfruit iced tea", "winter melon tea", "wintermelon", "winter melon drink", "wax gourd drink"): still nothing for brown sugar pearl milk or winter melon tea (plain bubble milk teas, a brown sugar latte in a branded cup, a branded bottle, winter melon milk tea in a branded cup, soups and plants). For passion fruit green tea there is one possible close match: "Passion fruit black tea" by T.Tseng (CC BY 2.0, a Taiwanese restaurant in Los Angeles), a red iced tea that would need trimming to leave out two side dishes. It is black tea, not green tea, so it was not downloaded; it waits for your decision.
- Searched, first round: Wikimedia Commons (search in English and Chinese, plus the categories Papaya milk, Winter melon punch, Dajipai, Deep fried chicken breasts (in Taiwan), Taiwan fried chicken, Bubble (milk) tea in Taiwan, Tiger Sugar, Passion fruit juice, Pickled cabbage, Stinky tofu with pickled cabbage, the Taichung night markets and Taiwanese Steak; several hundred files looked at).
- Searched, second round: Wikimedia Commons again in seven languages (English, Chinese, Japanese, Korean, Portuguese, Spanish and Russian) and the members of its food categories, and Flickr's openly licensed photos (CC BY, CC BY-SA, CC0 and public domain only; no "no derivatives" or "non-commercial" licences, since trimming a photo is a change). Openverse now needs an account key for its API and shows a bot check on its website, so it was not used. Unsplash and Pexels were not used: their own licences are not open licences.
- Rejected, with the reason:
  - Brown sugar pearl milk: every openly licensed photo has a shop name printed big on the cup (Tiger Sugar, Mixue, Regiustea, Boba Heaven) or shows another drink (plain bubble milk tea, a sundae, cheese-foam tea). One Flickr photo looked right, but that account's files are named like images copied from a search engine, so its licence cannot be trusted.
  - Passion fruit green tea: the one new candidate showed two cups without saying which was the passion fruit tea, no seeds were visible, and its lid had a shop logo.
  - Winter melon tea: the other photos show a bottled brand drink, winter melon milk tea (a different drink) or branded cups.
  - Also rejected: papaya juice (not papaya milk) and a mixed fruit smoothie; Korean-style kimchi and Japanese pickles; stinky tofu photos where the tofu fills the frame; Western breaded cutlets, popcorn chicken with a watermark and cutlets held by a person or in a logo bag; beef dishes that are not cubes (minute steak, pies, Korean barbecue).

## Task 2: the dish page hero shows the cartoon

- `DishHeroArt` (`apps/web/src/components/DishThumb.tsx`) is the hero of every dish page (`DishDetail.tsx`): the dish's cartoon, the same file as its card on Home and Food, large and centred on a warm plate with a soft spotlight and a faint ring, in the same 4:3 rounded frame. It settles in once (a plain fade with reduced motion). A dish without its own drawing gets its category emblem inside the ring, never a photo.
- Removed from the hero: the photo, the "Reference photo" badge, the credit line and the round cartoon sticker. Nothing else on the page changed.
- The Price Comparison summary box showed the same photo with a sticker; it now shows the cartoon too (an assumption, see below).
- The photo and licence data stay in the database and in [MEDIA_SOURCES.csv](MEDIA_SOURCES.csv).

## Task 3: Indonesian Red Fried Rice

- New drawing `apps/web/public/images/posters/red-fried-rice.svg`, drawn by `tools/illustrations/posters.py` with the same kit, outline, palette and 240 × 240 canvas as the other dishes: red-orange rice (chili and tomato), a fried egg, tomato and cucumber slices, shrimp crackers and a spoon on a plate. No chopsticks.
- `database/migrations/009_red_fried_rice_poster.sql` links the dish to it (applied to the local database).
- Checked on the dish page, the Food card, Price Comparison (box and summary), the stall menu and the plan's budget list (all read `illustration_key = red-fried-rice` from the API). The other 52 generated drawings came out byte-for-byte the same.
- The site describes the dish as "very well seasoned fried rice"; nothing there disagrees with the drawing.

## Checks

| Check | Result |
|---|---|
| Listing audit (`npm run media:listings -- --http …`) | 98 listings, 0 broken, 0 duplicates, 0 photos shared with another dish, **6 placeholders** (above); no two photos of the same dish look alike (the two papaya milk shots differ by more than 12 of 64 hash bits). Exit code 1 while placeholders remain, by design |
| Media audit (`npm run media:audit -- --http …`) | 360 files and requests checked, 0 problems (again after trimming the two older photos) ([MEDIA_AUDIT.md](MEDIA_AUDIT.md)); of the 96 items on sale, 89 show their stall's own photo, 1 an owner photo and 6 the stall sign |
| Typecheck | Pass (API and web) |
| Unit tests (run again after the 9 photos: same result) | API **82 / 82** (the stall photo test now checks the new `ref_own` flag); web **70 / 70** (new `posters.test.ts`: every cartoon name has its 240 × 240 drawing, and the fried rice drawing has its red rice and egg and no chopsticks) |
| Build | Pass, main file 595.72 kB (limit 600 kB). The 9 photos changed no website code |
| Browser tests | compare, redesign and round 2: **95 pass, 9 skipped on purpose, 0 fail** (run again after the 3 photos, the 9 photos and the 2 trims: same result) (new: the hero shows the cartoon with no photo, badge, sticker or credit; a dish without a drawing shows its emblem; the summary shows no photo). Journeys: **29 pass, 1 skipped on purpose, 0 fail** (run again after the 9 photos and the 2 trims; its credit test now accepts "via Flickr" and a Flickr Source link as well) |
| Page-by-page check (Playwright, Chrome) | All 32 dish pages, Home and Food, each at 1280 px and phone size, dark and light (128 dish pages): every hero shows exactly one cartoon that loads, no photo, badge, sticker or credit; all 92 stall photos load (non-zero width) and 6 cards show the stall sign; no photo twice on a page; no failed image request; no console errors. A Flickr photo's item page (Little Lantern Ice, Papaya Milk) shows "Photo: Joy, CC BY 2.0, via Flickr" with a Source link to the Flickr page |

## Files

New: `apps/api/src/scripts/listing-photo-audit.ts`, `apps/web/src/lib/posters.test.ts`, `apps/web/public/images/posters/red-fried-rice.svg`, `database/migrations/009_red_fried_rice_poster.sql`, the photos `apps/web/public/images/dishes/fried-chicken-cutlet-3-*.webp`, `-4-*` and `-5-*`, `winter-melon-tea-2-*.webp` and `-3-*`, `torched-beef-cubes-3-*.webp` to `-6-*`, `papaya-milk-3-*.webp` and `-4-*`, and `taiwanese-pickled-cabbage-2-*.webp` (480 and 1200 px each), `docs/LISTING_PHOTO_AUDIT.md`, this report.

Changed: `package.json`, `apps/api/package.json` (the `media:listings` command), `apps/api/src/sql/queries.ts` (`ref_own`), `apps/api/test/listing-photos.test.ts`, `apps/web/src/lib/types.ts`, `apps/web/src/components/DishThumb.tsx`, `apps/web/src/components/DishArt.tsx`, `apps/web/src/components/compare/CompareCards.tsx`, `apps/web/src/pages/DishDetail.tsx`, `apps/web/src/styles.css`, `tools/illustrations/posters.py`, `tools/dish-photos/fetch.py` (Flickr photos with a licence check, `download_width`, `artist_if_missing`, `--only`), `tools/dish-photos/build.mjs` (`crop` with `crop_reason`, "via Flickr" credits), `tools/dish-photos/manifest.json`, `database/reference-photos.sql` and `docs/MEDIA_SOURCES.csv` (regenerated), `e2e/round2.spec.ts`, `e2e/journeys.spec.ts`, `docs/DESIGN.md`, `docs/SOURCES.md`, `docs/QA.md`, `docs/UPDATE_3_CHECKLIST.md`, `docs/MEDIA_AUDIT.md`.

Teammates: after pulling, run `npm run db:migrate` (migration 009) and `npm run db:seed-demo` (loads the new stall photo mappings).

## Assumptions

- A listing whose card showed the stall sign because it only had the dish's general photo counts as a placeholder (the card showed no photo).
- Because the hero no longer shows a dish's general photo, that photo may be one stall's own photo. It stays the fallback picture for that dish's other listings on their own item pages.
- The Price Comparison summary shows the cartoon as well, so a dish's general photo does not appear above stall cards there either.
- A single stall's item page (`/menu-items/…`) keeps its photo gallery: it is that stall's page, not the dish hero.
- Photos with two or more servings were avoided, as in the earlier photo update.
- The winter melon tea photo has a handwritten "冬瓜茶" price label on the melon; it is not a brand logo. The beef cubes photo at Fengjia Firegrill has a camera date stamp in one corner, so its bottom 7% was trimmed (`crop_bottom` in the manifest); the trimmed photo was checked and the stamp is gone. (An earlier version of this report said 8%: the manifest had been changed to 0.08 after the photo was built at 0.07. It is now back at 0.07, matching the file on the site.)
- Eight photos are trimmed (`crop` in the manifest, with the reason): six of the new ones and, later, the two older ones with a shop sign behind the food. They were trimmed to cut out a shop name on a plate, box, bag or cup, or to leave out other food on the table. Each trim was checked by eye, zoomed in at its edges, before building. Trimming is allowed by all of their licences (CC0, CC BY and CC BY-SA); the credit and source link stay with each photo.
- The coffee chain's name is printed down one side of the second winter melon tea cup (Hilltop Tea Cart), so the trim keeps the other two thirds of the cup and the cup is cut off at one side.
- The two Flickr papaya milk photos show the same glass, photographed from an angle and from straight above. They look clearly different (the listing audit's look check agrees), so both were used, for two different stalls.
- The Commons author field of the beef skewer photo (Schoolgate Sausage Grill) is empty. Its file page marks it as the uploader's own work, so the uploader, Valenzuela400, is credited (`artist_if_missing` in the manifest).
- Flickr photos are credited "via Flickr" instead of "via Wikimedia Commons", and their "Source" link goes to the Flickr photo page.
- Leaf & Pearl Tea House's Winter Melon Tea is marked sold out. It still has a card on the dish page, so it counts here (98 listings); the media audit counts only items on sale now (96).
