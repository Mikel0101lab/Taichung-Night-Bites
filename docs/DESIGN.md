# Design notes

## Direction

Warm and practical (Update 2): beige page sections, white cards, deep espresso text and a controlled caramel-brown accent, with food photos and the two cartoon illustrations supplying most of the colour. Listings show the stall's own photo; until there is one, a labelled reference photo of the same dish, and otherwise an honest "Photo coming soon". No green brand surfaces remain; green is used only for small success states. It should read as a trustworthy local guide, not a delivery app.

## Tokens (`apps/web/src/styles.css`)

Raw values live on `:root` (light) and `[data-theme='dark']` as `--tnb-*` variables. Tailwind v4 reads them through `@theme inline`, so components use the same classes in both themes and never need `dark:` variants.

| Tailwind token | Light | Dark | Use |
|---|---|---|---|
| `canvas` | `#f5efe6` | `#1b1815` | Page background (beige) |
| `surface` | `#ffffff` | `#24201c` | Cards, forms, header, dialogs |
| `raised` | `#fbf8f3` | `#302923` | Subtle surface: inputs, wells, placeholders |
| `fg` / `muted` | `#2b2520` / `#716459` | `#f6eee4` / `#bdb1a4` | Main / supporting text |
| `line` | `#d7cabc` | `#544a40` | Decorative borders and dividers only |
| `line-strong` | `#857262` | `#958777` | Control borders that need 3:1+ (inputs, selected rows) |
| `focus` | `#74513a` | `#d8bb93` | Keyboard focus ring |
| `accent` / `accent-soft` / `on-accent` | `#74513a` / `#e7d5bc` / `#ffffff` | `#d8bb93` / `#423629` / `#2a2018` | Main actions, links, selected states; soft accent never sits under supporting text (3.99:1) |
| `success` (+ `-soft`) | `#2f6b45` | `#8fc79f` | Small semantic success states only |
| `danger`, `warning` (+ `-soft`) | | | Errors and destructive actions; sold out and pending |
| `star` / `star-empty` | `#a86400` / `#ddd0c1` | `#e7b24a` / `#4a4038` | Ratings (always with a number beside them) |
| `night`, `night-soft`, `on-night`, `night-accent` | `#17110d`, `#241b15`, `#f8f1e7`, `#ecd2a8` | same | Text over the hero art and photographs |

Content width is 1240 px (`.container-page`). The boxed look around the home `h1` was the browser focus outline drawn after route focus moved to the heading; programmatic focus targets (`[data-page-heading]`, `main[tabindex='-1']`) no longer draw it, while keyboard focus on controls is unchanged.

Shared classes: `btn` with `btn-primary`, `btn-secondary`, `btn-quiet`, `btn-danger`, `btn-on-night`, `btn-sm`; `icon-btn`; `card`, `card-interactive`; `chip`, `chip-accent`, `chip-warning`, `chip-danger`; `input`; `photo-placeholder`; and the Radix animation classes `overlay`, `sheet-bottom`, `dialog-center`.

Colour pairs were picked for WCAG AA contrast. Focus is always visible as a 2 px accent ring with an offset. Photos are never tinted by the theme.

## Theme

- `apps/web/public/theme-init.js` runs in `<head>` before the app: saved choice (`localStorage` key `tnb-theme`) first, otherwise the device's `prefers-color-scheme`. This prevents a flash of the wrong theme.
- `ThemeToggle` (`lib/theme.tsx`) sits beside the role badge in the header. It is a toggle button labelled "Dark theme" with `aria-pressed`, a 44 px target, and a 180 ms colour transition that is skipped under reduced motion.

## Typography

**DM Sans Variable** (self-hosted via `@fontsource-variable`) for everything, with Noto Sans TC / Microsoft JhengHei / PingFang TC as fallbacks for Chinese text. No font CDN request is made. Prices use tabular numerals (`tabular`).

## Components (`apps/web/src/components`)

- `Layout.tsx`: header (wordmark, desktop nav, role badge, theme toggle, plan link with count, account, mobile menu), footer (brand line, market addresses with Directions links, explore links, preview contacts, the sample-data note). There is no Credits link or page (Update 2).
- `ui.tsx`: `Reveal`, `Stars`, `RatingSummary`, `StarInput` (radio group), `MarketHours`, skeletons, `ErrorState`, `EmptyState`, `StatusMessage`, `Pagination`, `ConfirmDialog` (Radix, focus returns to its trigger), `Field`, `PageIntro`, `Breadcrumbs`.
- `Photo.tsx`: `ListingPhoto` (owner cover, then a "Reference photo" of the same dish with its credit in the tooltip, then "Photo coming soon"), `Gallery` with thumbnail strip and lightbox (Previous/Next buttons, arrow keys, Escape, focus return; no swipe gesture yet). With no owner photos, the item page shows the reference photo in a figure whose caption says it is not this stall's serving, with creator, licence and a Source link.
- `DishArt.tsx`: original SVG dish cartoons, the fallback on the home cards when a dish has no photo at all.
- `AddToPlan.tsx`: "Add to plan" button, budget dialog, and the guest sign-in prompt hook.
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
| Home hero | Illustration fades in from a 1.035 scale; eyebrow, heading, copy and search rise in a 40–140 ms stagger (`hero-step-1..3`), about 560 ms end to end. Text never starts transparent. |
| Scroll | `Reveal`: fade + 16 px rise when a block enters the viewport; anything already on screen is shown at once and a 1.2 s fallback shows everything. |
| Food and market cards | 3 px hover lift, image scale 1.03, press feedback (`card-interactive`). |
| Search, filters, pagination | `anim-results`: the new set fades and settles 6 px (Explore, Budget planner). The count and totals render immediately. |
| Add to plan | Only after the server accepts: the button turns to "Added" with a check, a small copy of the dish photo glides to the header basket (`flyToCart`, 340 ms, `aria-hidden`, no pointer events, cancelled if the basket leaves the page), the basket pulses and its badge pops. |
| Quantity and removal | The changed number gets a short tint (`anim-value`); a removed row fades and collapses (Motion `AnimatePresence`); the budget bar animates its width to the server's figure. |
| Sheet, dialogs, lightbox | Fade + slide/scale keyed to Radix `data-state`; gallery cover and lightbox image cross-fade, the selected thumbnail is outlined. |
| Theme toggle | Sun/moon swap and a 180 ms colour transition (`html.theme-transition`). |
| Route change | 180 ms `anim-page` fade from 55 % opacity; focus moves to the page heading and scroll resets. |

Mostly CSS, because frame-driven JS entrance animations stalled in throttled or background tabs during testing and left content invisible. CSS animations are time-based and always finish; no effect loops for more than a second except loading skeleton shimmer.

**Reduced motion:** travel, scaling, the hero rise, badge pop, skeleton shimmer and the add-to-plan flight are removed; slide-in sheets and dialogs become plain fades; colour changes and state feedback (Added, tints, toasts) stay. `MotionConfig reducedMotion="user"` does the same for Motion, and the cart row exit becomes a fade. Numbers, navigation and forms never wait on an animation. A Playwright test checks the reduced-motion styles.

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

**Illustrations (Update 2).** Both are drawn as SVG by `tools/illustrations/draw.py` and rendered to WebP by `tools/illustrations/render.mjs` (sources: `tools/illustrations/*.svg`).

- *Hero* (`night-market-hero-*.webp`, 2200×1000, about 2.2:1): a lantern-lit market lane at night, with the darker, calmer left side for the heading and search. A separate portrait crop of the lane (`night-market-hero-mobile-*.webp`) is served below 768 px through `<picture>`.
- *Review panel* (`night-market-review-panel-*.webp`, 1000×1150): one drink stall at night — striped awning, a sign with a cup icon (no lettering), shelves of jars, a smiling vendor holding up a bubble tea, steaming bowls and a snack cone on the counter, lanterns and lit windows behind — with a dark, calm lower band for the line "Rate the bites you loved, so the next newcomer knows where to queue." It sits beside the sign-in and sign-up forms from 1024 px up. **Known gap:** the brief asked for the narrow-lane perspective and strolling visitors of the Yizhong photo; this version is a single stall front with neither (see `UPDATE_2_PROGRESS.md`).
- Neither contains text, logos, brands or UI; all headings and buttons over them are real HTML.
