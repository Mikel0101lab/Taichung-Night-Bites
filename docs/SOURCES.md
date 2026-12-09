# Sources and data honesty

**All stalls, dishes, prices, reviews and users in the seed data are fictional demonstration data.** The site says so in a notice on every page.

## Market facts

The three markets (Tunghai, Fengjia, Yizhong) are real places in Taichung. Their seed descriptions, approximate opening hours, open days, transport notes and coordinates are **general, unverified approximations** written for the demo. They were **not** checked against an official source during this project, so no source or access date is listed.

In `apps/web/src/content/marketNotes.ts`, every market has `verified: false`, and the site labels these details as unverified and asks visitors to check before going.

To verify them later:

1. Check each fact against an official or reliable source (the Taichung City Government tourism site, or the market's own page).
2. Update the row in `database/tools/generate_seed.py` and regenerate `seed.sql`.
3. Set `verified: true` and add the source URL and access date in `marketNotes.ts` and in this file.

## Images

No third-party images are used. See the asset manifest in `apps/web/src/content/assets.ts`.
