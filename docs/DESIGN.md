# Design notes

## Direction

Night Market Editorial (final redesign, December 2026): a cream page, white cards, espresso text, a chili-red accent and amber fills, taken from the lanterns of the three markets. Dish cards on Home and Food are original cartoon posters (SVG drawn in code, never dish photos); the dish, stall and listing pages keep the real and reference photos. Round 2 (11 December 2026) adds a real fried-chicken photo hero on Home, puts the market photos on the market cards, gives the Top 10 a story panel, and redesigns Price Comparison in the same system (the frozen `.compare-baseline` look is gone; `e2e/compare.spec.ts` guards its behaviour). Listings show the stall's own photo; until there is one, a labelled reference photo of the same dish, and otherwise an honest "Photo coming soon". Green is used only for small success states. It should read as a trustworthy local guide, not a delivery app.

## Tokens (`apps/web/src/styles.css`)

Raw values live on `:root` (light) and `[data-theme='dark']` as `--tnb-*` variables. Tailwind v4 reads them through `@theme inline`, so components use the same classes in both themes and never need `dark:` variants.

| Tailwind token | Light | Dark | Use |
|---|---|---|---|
| `canvas` | `#f7efe3` | `#1f1916` | Page background (cream) |
| `surface` | `#ffffff` | `#2b231f` | Cards, forms, header, dialogs |
| `raised` | `#fbf6ee` | `#352b26` | Subtle surface: inputs, wells, placeholders |
| `plate` | `#f4e4cf` | `#3b2f29` | The plate behind dish art and category icons |
| `fg` / `muted` | `#2b221c` / `#6a5a4d` | `#f7eee5` / `#d7c7ba` | Main / supporting text (13.7:1 and 5.8:1 on the light page) |
| `line` | `#e3dacf` | `#3e3530` | Decorative borders and dividers only |
| `line-strong` | `#8f7b69` | `#8c7a6e` | Control borders that need 3:1+ (inputs, pills, selected rows) |
| `focus` / `accent` | `#963926` (chili) | `#f2aa86` (peach) | Keyboard focus ring, main actions, links, selected states (6.3:1 on the light page; white on chili 7.2:1) |
| `accent-strong` / `accent-soft` / `on-accent` | `#7c2e1e` / `#f5e2d8` / `#ffffff` | `#f6c0a3` / `#4a3128` / `#2b1a12` | Hover, selected fills, text on the accent |
| `highlight` | `#d9a04c` | `#d9a04c` | Amber fills such as the hero stickers, always with espresso text (6.7:1) |
| `success`, `danger`, `warning` (+ `-soft`) | | | Small semantic states only: saved, errors and destructive actions, sold out and pending |
| `star` / `star-empty` | `#a8650e` / `#e0d3c4` | `#e8b45e` / `#4a4038` | Ratings (always with a number beside them) |
| `night`, `night-soft`, `on-night`, `night-accent` | `#17110d`, `#241b15`, `#f8f1e7`, `#ecd2a8` | same | Text over the hero art and photographs |

Header, footer, Home and Food use `.container-wide` (1440 px); other pages keep `.container-page` (1240 px). Shape tokens (`--btn-radius`, `--input-radius`, `--card-radius`, `--card-lift`, `--header-h`) keep buttons, inputs and cards consistent; `--header-h` is 120 px on phones (the nav becomes a second row of pills) and 72 px from 1024 px, and every sticky offset uses it. The boxed look around the home `h1` was the browser focus outline drawn after route focus moved to the heading; programmatic focus targets (`[data-page-heading]`, `main[tabindex='-1']`) no longer draw it, while keyboard focus on controls is unchanged.

Shared classes: `btn` with `btn-primary`, `btn-secondary`, `btn-quiet`, `btn-danger`, `btn-on-night`, `btn-ink` (round 2: espresso pill with cream text, cream with espresso in dark mode; "Add to plan" on Compare stall cards), `btn-sm`; `icon-btn`; `card`, `card-interactive`; `chip`, `chip-accent`, `chip-warning`, `chip-danger`; `input`; `photo-placeholder`; `btn-lead` with `btn-lead-icon` (pill button with a round icon on the left); `choice` with `choice-mark` (selectable pill that shows a check or a cross, with `aria-pressed`); the redesign parts `poster*`, `cat-option`, `market-card`, `market-guide`, `rail` and `ing-pill`; the round 2 parts `hero-*`, `story-*` (Top 10 story), `dd-*` (Compare dropdowns), `cmp-*` and `offer-*` (Compare summary and stall cards); and the Radix animation classes `overlay`, `sheet-bottom`, `dialog-center`. Every round 2 box uses `--card-radius` outside and `calc(var(--card-radius) - padding)` inside; dropdown buttons use `--input-radius`; pills stay round.

Colour pairs were picked for WCAG AA contrast. Focus is always visible as a 2 px accent ring with an offset. Photos are never tinted by the theme.

## Theme

- `apps/web/public/theme-init.js` runs in `<head>` before the app: saved choice (`localStorage` key `tnb-theme`) first, otherwise the device's `prefers-color-scheme`. This prevents a flash of the wrong theme.
- `ThemeToggle` (`lib/theme.tsx`) sits beside the role badge in the header. It is a toggle button labelled "Dark theme" with `aria-pressed`, a 44 px target, and a 180 ms colour transition that is skipped under reduced motion.

## Typography

**Bricolage Grotesque Variable** for headings (`font-display`, weight 600) and **DM Sans Variable** for body text, both self-hosted via `@fontsource-variable`, with Noto Sans TC / Microsoft JhengHei / PingFang TC as fallbacks for Chinese text. No font CDN request is made. Prices use tabular numerals (`tabular`).

## Components (`apps/web/src/components`)

- `Layout.tsx`: header (wordmark left; Home, Food and Price Comparison centred with `aria-current`; then theme toggle, plan link with count, role badge and account; below 1024 px the nav becomes a second row of pills), wide footer (brand line, Food links, market addresses with Directions links, preview contacts, the sample-data note). `/markets` and `/markets/:id` redirect to Food with that market selected. There is no Credits link or page (Update 2).
- `ui.tsx`: `Reveal`, `Stars`, `RatingSummary`, `StarInput` (radio group), `MarketHours`, skeletons, `ErrorState`, `EmptyState`, `StatusMessage`, `Pagination`, `ConfirmDialog` (Radix, focus returns to its trigger), `Field`, `PageIntro`, `Breadcrumbs`.
- `Photo.tsx`: `ListingPhoto` (owner cover, then a "Reference photo" of the same dish with its credit in the tooltip, then "Photo coming soon"), `Gallery` with thumbnail strip and lightbox (Previous/Next buttons, arrow keys, Escape, focus return; no swipe gesture yet). With no owner photos, the item page shows the reference photo in a figure whose caption says it is not this stall's serving, with creator, licence and a Source link.
- `DishArt.tsx`: maps `illustration_key` to a cartoon poster in `public/images/posters/`; a dish without its own art shows its category emblem.
- `PosterCard.tsx`: one dish as an illustrated poster (Home and Food). The whole card is one link named after the dish; name, rating and price are live text. It never shows photos. Narrow cards stack the rating and the price (a container query), so every card in a row matches. Optional `describedBy`, `action` and `children` carry the Top 10 story.
- Home Top 10 story (`pages/Home.tsx`, `StoryItem`): from 1024 px with a mouse, hovering or focusing a card scales it to 1.04 and slides a panel out to its right (left for columns 4 and 5) after a 120 ms intent delay: description, up to five ingredients, "Sold by N stalls in …" (counted like Compare), Open the dish page and Compare prices. Escape hides it; it starts at the card's top and stays above the neighbour's name (narrow cards drop the chips and the stall line). Elsewhere an "About this dish" button (44 px, `aria-expanded`) opens the story inside the card. The story is also the card link's `aria-describedby` text; the panel's text is a hidden duplicate.
- `CategoryPicker.tsx`: round category icons with labels; links on Home, a radio group on Food.
- `MarketCards.tsx`: Home's market cards (each opens Food with that market selected) and Food's market picker, both with the real market photos (lazy on Home, normal on Food; a photo that fails falls back to the market's poster scene). A near-solid espresso band (`--shade`, about 90 % where the words sit) keeps the names above 4.5:1 over any neon. A market's visiting guide (hours, where, getting there, paying) opens on mouse hover or with the Visiting guide button (`aria-expanded`, Escape closes it) and overlays the content below, so nothing moves.
- `IngredientRail.tsx`: the Leave out box. "No peanuts listed" first, then the ingredients flagged `allergen_flag`, the rest behind More ingredients; pressed ones always stay visible.
- `AddToPlan.tsx`: "Add to plan" button, budget dialog, and the guest sign-in prompt hook. With `toggle` (Compare stall cards only) it is a `btn-ink` pill that turns into "Remove from plan" once the listing is in the plan; everywhere else it keeps adding portions and shows "In plan ×N".
- `compare/Dropdown.tsx`: the Dish and Market boxes, no new dependency. Market is the WAI-ARIA select-only combobox (focus stays on the button; arrows, Home/End, Enter/Space, Escape, typeahead); Dish opens a popup whose search field is the combobox. Option ids are keyed by value, so the 10 s live refresh never moves the highlight; each option's name includes its stall count; focus returns to the button. Loading shows a skeleton line, an error shows "Couldn't load dishes" with Retry.
- `compare/CompareCards.tsx`: `SummaryBox` (the wide "À la carte" row: dish, story, the polite status line, per-market counts, Query C's mean, lowest and highest listing price with its note, and an outline "Open the full dish page"), `OfferCard` (photo panel with the owner photo, a labelled reference photo, or the poster; market tag, rating, stall name and photo linking to the listing, "Stall details", Lowest price / Best rated chips, price and the ink Add to plan) and `EndCard` (View more with +N listings, or "That's every stall"). Below 640 px the cards become compact rows in one bordered list.
- `AuthPrompt.tsx`: "Sign in to build your snack plan." / "Sign in to share your review." dialog with Sign in, Create account and Keep browsing.
- `Toast.tsx`: polite status toasts (errors use `role="alert"`), kept above the mobile plan bar.

## Motion

One system, defined once: `apps/web/src/lib/motion.ts` (durations, easing, Motion presets, the add-to-plan flight) and the matching `--dur-*` tokens in `styles.css`. No component sets its own magic numbers.

| Token | ms | Used for |
|---|---|---|
| `--dur-press` | 120 | Button and card press |
| `--dur-control` / `--dur-hover` | 180 | Hover, focus, nav and category-tab indicator (`MOTION.control`), theme toggle, route change |
| `--dur-feedback` | 220 | Status messages, new result sets, cart row exit (`MOTION.rowExit`), badge pop, budget bar |
| `--dur-sheet` / `--dur-sheet-out` | 240 / 180 | Plan sheet, dialogs, lightbox |
| `--dur-reveal` | 320 | Section fade with 16 px travel on scroll, once per visit |
| `--dur-entrance` | 560 | First-visit hero sequence |

| Surface | What moves |
|---|---|
| Home hero | The fried chicken photo fades in once decoded (from a 1.035 scale), then floats: 6 s ease-in-out, 10 px up and 1° of sway, transform only. Heading, copy and search rise in a 40–140 ms stagger (`hero-step-1..3`) and the Crispy and Peppery stickers pop in. Light and vignette are baked into the photos; one contact shadow, no glow. Text never starts transparent. |
| Top 10 story | Card scales to 1.04 and the panel slides 6 px and fades in over 220 ms after a 120 ms hover delay (none on keyboard focus). |
| Market photos | Hover lifts the card 4 px, zooms the photo to 1.07 over 420 ms and deepens the shadow. |
| Compare | Dropdowns open in 180 ms (fade, 6 px drop, 0.98 → 1 scale) and close in 140 ms; a new dish or market brings the cards in with `anim-fade-up` and a 40 ms stagger; a live refresh never re-animates them, a stall that disappears fades out, a changed price gets the `anim-value` tint; Remove from plan fades in. |
| Scroll | `Reveal`: fade + 16 px rise when a block enters the viewport; anything already on screen is shown at once and a 1.2 s fallback shows everything. |
| Food and market cards | Lift on hover (`--card-lift`) and press feedback (`card-interactive`); poster art does not zoom. |
| Visiting guide | Fades in with a 6 px drop (`guide-in`); the cards around it never move. |
| Search, filters, pagination | `anim-results`: the new set fades and settles 6 px (Explore, Budget planner). The count and totals render immediately. |
| Add to plan | Only after the server accepts: the button turns to "Added" with a check, a small copy of the dish photo glides to the header basket (`flyToCart`, 340 ms, `aria-hidden`, no pointer events, cancelled if the basket leaves the page), the basket pulses and its badge pops. |
| Quantity and removal | The changed number gets a short tint (`anim-value`); a removed row fades and collapses (Motion `AnimatePresence`); the budget bar animates its width to the server's figure. |
| Sheet, dialogs, lightbox | Fade + slide/scale keyed to Radix `data-state`; gallery cover and lightbox image cross-fade, the selected thumbnail is outlined. |
| Theme toggle | Sun/moon swap and a 180 ms colour transition (`html.theme-transition`). |
| Route change | 180 ms `anim-page` fade from 55 % opacity; focus moves to the page heading and scroll resets. |

Mostly CSS, because frame-driven JS entrance animations stalled in throttled or background tabs during testing and left content invisible. CSS animations are time-based and always finish; no effect loops for more than a second except loading skeleton shimmer.

**Reduced motion:** travel, scaling, the hero rise and float, the Top 10 card scale and panel slide, market photo zoom, badge pop, skeleton shimmer and the add-to-plan flight are removed; slide-in sheets and dialogs become plain fades; colour changes and state feedback (Added, tints, toasts) stay. `MotionConfig reducedMotion="user"` does the same for Motion, and the cart row exit becomes a fade. Numbers, navigation and forms never wait on an animation. A Playwright test checks the reduced-motion styles.

## Responsive layout

Checked at 360, 390, 768, 1024 and 1440 px. On narrow phones the wordmark wraps to two lines so the header buttons always fit. Grid children use `min-w-0` so long content cannot widen the page. Wide admin tables scroll inside their own container. The plan summary is a sticky sidebar on desktop and a bottom bar with a sheet on phones.

## Accessibility checklist (implemented)

- Skip link, landmarks, one `h1` per page.
- Every form field has a label; errors are linked with `aria-describedby` and announced.
- Star input is a radio group with text labels ("4 stars").
- Dialogs, sheet and lightbox trap focus, close on Escape, and return focus.
- Upload progress is a labelled `progressbar`; cart and form results are announced once, not per animation frame.
- Ratings never rely on colour alone. Hit targets are at least 40 px.

## Images

See the table in [SOURCES.md](SOURCES.md), `docs/MEDIA_SOURCES.csv` and the manifest in `apps/web/src/content/assets.ts`. Market photos use fixed aspect ratios with centred cropping, and they have width, height and alt text.

**Home hero photo (round 2).** `apps/web/public/images/hero/`: `chicken-cutout.webp` (710×900 with transparency, about 136 KB) and `night-market-blur-960.jpg` / `-1920.jpg` (about 19 / 49 KB). The background is a real `<img>` with `srcset`, `sizes="100vw"` and high fetch priority, so the browser finds the page's largest image at once; the chicken loads at normal priority and fades in when decoded. How they were made is in [SOURCES.md](SOURCES.md).

**Dish posters (final redesign).** `tools/illustrations/posters.py` (with `poster_kit.py`, Python standard library only) writes 52 SVG files to `apps/web/public/images/posters/`: 31 dishes, 6 category emblems, 4 market scenes, the hero cutlet (a short steam animation that stops under reduced motion) and 10 ingredient icons. Style: 3 px espresso outline, one shade and one highlight, stipple texture and a 1 px print offset. Run `python tools/illustrations/posters.py` to redraw them.

**Illustrations (Update 2).** Both are drawn as SVG by `tools/illustrations/draw.py` and rendered to WebP by `tools/illustrations/render.mjs` (sources: `tools/illustrations/*.svg`).

- *Hero* (`night-market-hero-*.webp`, 2200×1000, about 2.2:1; not shown on Home since the final redesign, where the cutlet poster replaced it): a lantern-lit market lane at night, with the darker, calmer left side for the heading and search. A separate portrait crop of the lane (`night-market-hero-mobile-*.webp`) is served below 768 px through `<picture>`.
- *Review panel* (`night-market-review-panel-*.webp`, 1000×1150): one drink stall at night — striped awning, a sign with a cup icon (no lettering), shelves of jars, a smiling vendor holding up a bubble tea, steaming bowls and a snack cone on the counter, lanterns and lit windows behind — with a dark, calm lower band for the line "Rate the bites you loved, so the next newcomer knows where to queue." It sits beside the sign-in and sign-up forms from 1024 px up. **Known gap:** the brief asked for the narrow-lane perspective and strolling visitors of the Yizhong photo; this version is a single stall front with neither (see `UPDATE_2_PROGRESS.md`).
- Neither contains text, logos, brands or UI; all headings and buttons over them are real HTML.
