# Sources and data honesty

**All stalls, dishes, prices, reviews, users and contact details in the seed data are fictional sample data.** The site says so in the footer. (Update 2 removed the public Credits page; image provenance is kept in this repository instead, see below.)

## Market addresses

The three markets are real places in Taichung. Their street-area addresses (stored in `Market.address` and `Market.address_zh` by migration `002`, and repeated in `apps/web/src/content/site.ts`) are the ones given in the upgrade brief. The brief says they were checked against official Taichung tourism information on 9 December 2026 and cites:

| Market | Address used | Source cited by the brief |
|---|---|---|
| Tunghai Night Market | Xinxing Road, Longjing District · 臺中市龍井區新興路 | https://travel.taichung.gov.tw/zh-tw/tourist/tour/1128 |
| Fengjia Night Market | Wenhua Road, Xitun District · 臺中市西屯區文華路 | https://travel.taichung.gov.tw/zh-tw/Attractions/intro/39 |
| Yizhong Street Night Market | Yizhong Street, North District · 臺中市北區一中街 | https://travel.taichung.gov.tw/zh-tw/Attractions/Intro/400/ |

These pages were **not** re-checked while making this change. The markets are street areas, so no building number is given. Directions links open Google Maps with the Chinese address as the destination.

## Opening hours and transport notes

Descriptions, opening hours, open days, transport notes and coordinates are still **general approximations** written for the demo. They have not been checked against an official source. In `apps/web/src/content/marketNotes.ts` every market has `verified: false`, and the site asks visitors to check before going. Verifying addresses does not verify hours.

## Images

There is no public credits page any more (Update 2, U2-09). Provenance for every image the site ships is recorded here and in `docs/MEDIA_SOURCES.csv`. Reference photos still carry their creator and licence next to the photo on the item page, because their licences ask for attribution.

| Image | Source | Licence |
|---|---|---|
| Home hero photo (`apps/web/public/images/hero/`, round 2) | The fried chicken photo was supplied by the site owner with the round 2 brief. The brand print on its paper bag was removed (logo, words and imprint inpainted from the surrounding paper; the bag's two blue side stripes kept), the chicken and bag were cut out above the hand, and a slight brightness and contrast lift was baked in. The blurred background is the supplied Fengjia market photo, scaled, blurred, darkened, warmed and vignetted. Made with Pillow and NumPy by `handoff/round2/hero_photo.py`, which stays in the git-ignored `handoff/` folder with the branded original, so neither is ever committed. | No licence is asserted here. Confirm you have the right to publish the photo before a public launch. |
| Sign-in panel illustration, and the earlier Home hero illustration that Home no longer shows (`apps/web/public/images/illustrations/`) | Original flat-vector cartoons drawn by a script written for this project (`tools/illustrations/draw.py`), rendered to WebP by `tools/illustrations/render.mjs`. Loosely based on the supplied Fengjia and Yizhong street photos (lanterns, awnings, crowds). Not AI-generated, not traced from a photo, no text, logos or brands. | Original work for this site |
| Dish reference photos (`apps/web/public/images/dishes/`: 26 dishes, plus one photo per stall listing since Update 3) | Wikimedia Commons, chosen by hand after viewing every candidate; downloaded through the Commons API by `tools/dish-photos/fetch.py`, resized by `tools/dish-photos/build.mjs`. Since the master prompt (13 December 2026) two stall photos come from Flickr (`fetch.py` checks that each photo page still links its Creative Commons licence), and a few photos are cropped to cut out a shop name, a printed logo, another food or a camera date stamp (the reason for each is in the CSV); nothing else is edited | CC0, public domain, "Copyrighted free use", CC BY 2.0/4.0 or CC BY-SA 2.0/3.0/4.0, per photo in `docs/MEDIA_SOURCES.csv` (creator, licence, source page, and any crop). Credits read "via Wikimedia Commons" or "via Flickr". Shown only for listings without their own photo, always labelled "Reference photo" with the credit and a Source link. |
| Market photos (`apps/web/public/images/markets/`) | Supplied by the site owner with the upgrade brief. Since round 2 they are also the market cards on Home and Food. | No licence is asserted here. Confirm you have the right to publish them before a public launch. |
| Dish cartoons (`components/DishArt.tsx`) | Original SVG drawn in code for this site | Original work; a fallback where a dish has no photo |
| Menu photos | Uploaded by Stall Owners through the Stall Owner area | Owners upload their own photos. An owner photo always replaces the reference photo. |

Five seeded dishes have **no** reference photo because no accurate, licence-compatible photo was found: Brown Sugar Pearl Milk, Fried Shrimp Rolls, Passion Fruit Green Tea, Taiwanese Pickled Cabbage and Torched Beef Cubes (reasons in `docs/MEDIA_SOURCES.csv`). Their listings show "Photo coming soon" until a stall uploads one; no photo of a different food was substituted.

The asset manifest is `apps/web/src/content/assets.ts`. `npm run media:audit` reports which image every public listing resolves to and checks that each file exists (add `-- --http http://localhost:5173` to request every URL); its last output is `docs/MEDIA_AUDIT.md`.
