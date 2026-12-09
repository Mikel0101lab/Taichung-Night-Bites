# Sources and data honesty

**All stalls, dishes, prices, reviews, users and contact details in the seed data are fictional sample data.** The site says so in the footer and on the Credits page.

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

| Image | Source | Licence |
|---|---|---|
| Market photos (`apps/web/public/images/markets/`) | Supplied by the site owner with the upgrade brief | No licence is asserted here. The site credits them as "Photo supplied by the site owner". Confirm you have the right to publish them before a public launch. |
| Dish cartoons (`components/DishArt.tsx`) | Original SVG drawn in code for this site | Original work; shown on the homepage only and never presented as a stall's real food |
| Menu photos | Uploaded by stall owners through the owner area | Owners upload their own photos; until they do, the site shows "Photo coming soon" |

The asset manifest is `apps/web/src/content/assets.ts`.
