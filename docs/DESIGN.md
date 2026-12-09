# Design notes

## Direction

Calm and practical: neutral surfaces, one green accent, and real photographs of the markets doing the atmosphere. Food cartoons are a homepage accent only; everywhere else the site shows the owner's real photos or an honest "Photo coming soon". It should read as a trustworthy local guide, not a delivery app.

## Tokens (`apps/web/src/styles.css`)

Raw values live on `:root` (light) and `[data-theme='dark']` as `--tnb-*` variables. Tailwind v4 reads them through `@theme inline`, so components use the same classes in both themes and never need `dark:` variants.

| Tailwind token | Light | Dark | Use |
|---|---|---|---|
| `canvas` | `#fafaf7` | `#111512` | Page background |
| `surface` | `#ffffff` | `#171b18` | Cards, header, dialogs |
| `raised` | `#f1f3ee` | `#202722` | Inputs, wells, placeholders |
| `fg` / `muted` | `#20241f` / `#626960` | `#f3f4ee` / `#a9b2a8` | Text / secondary text |
| `line` / `line-strong` | `#dde3da` / `#b9c2b5` | `#354138` / `#4a584e` | Borders |
| `accent` / `accent-soft` / `on-accent` | `#356448` / `#e4eee5` / `#ffffff` | `#a6cfa6` / `#1f3325` / `#122116` | Primary actions, focus ring, links, selected states |
| `danger`, `warning` (+ `-soft`) | | | Errors and destructive actions; sold out and pending |
| `star` / `star-empty` | `#b86e00` | `#e7b24a` | Ratings (always with a number beside them) |
| `night`, `on-night`, `night-accent` | fixed | fixed | Text over photographs, same in both themes |

Shared classes: `btn` with `btn-primary`, `btn-secondary`, `btn-quiet`, `btn-danger`, `btn-on-night`, `btn-sm`; `icon-btn`; `card`, `card-interactive`; `chip`, `chip-accent`, `chip-warning`, `chip-danger`; `input`; `photo-placeholder`; and the Radix animation classes `overlay`, `sheet-bottom`, `dialog-center`.

Colour pairs were picked for WCAG AA contrast. Focus is always visible as a 2 px accent ring with an offset. Photos are never tinted by the theme.

## Theme

- `apps/web/public/theme-init.js` runs in `<head>` before the app: saved choice (`localStorage` key `tnb-theme`) first, otherwise the device's `prefers-color-scheme`. This prevents a flash of the wrong theme.
- `ThemeToggle` (`lib/theme.tsx`) sits beside the role badge in the header. It is a toggle button labelled "Dark theme" with `aria-pressed`, a 44 px target, and a 180 ms colour transition that is skipped under reduced motion.

## Typography

**DM Sans Variable** (self-hosted via `@fontsource-variable`) for everything, with Noto Sans TC / Microsoft JhengHei / PingFang TC as fallbacks for Chinese text. No font CDN request is made. Prices use tabular numerals (`tabular`).

## Components (`apps/web/src/components`)

- `Layout.tsx`: header (wordmark, desktop nav, role badge, theme toggle, plan link with count, account, mobile menu), footer (brand line, market addresses with Directions links, explore links, preview contacts, credits).
- `ui.tsx`: `Reveal`, `Stars`, `RatingSummary`, `StarInput` (radio group), `MarketHours`, skeletons, `ErrorState`, `EmptyState`, `StatusMessage`, `Pagination`, `ConfirmDialog` (Radix, focus returns to its trigger), `Field`, `PageIntro`, `Breadcrumbs`.
- `Photo.tsx`: `ListingPhoto` (owner cover or "Photo coming soon"), `Gallery` with thumbnail strip and lightbox (Previous/Next buttons, arrow keys, Escape, focus return; no swipe gesture yet).
- `DishArt.tsx`: original SVG dish cartoons, used on the homepage only.
- `AddToPlan.tsx`: "Add to plan" button, budget dialog, and the guest sign-in prompt hook.
- `AuthPrompt.tsx`: "Sign in to build your snack plan." / "Sign in to share your review." dialog with Sign in, Create account and Keep browsing.
- `Toast.tsx`: polite status toasts (errors use `role="alert"`), kept above the mobile plan bar.

## Motion

| Element | Effect | Implementation |
|---|---|---|
| Page change | 220 ms fade/rise | CSS `anim-page` |
| Cards and sections | Short fade-up, reveal on scroll | CSS `anim-fade-up`, `Reveal` (content shown after 1.2 s regardless) |
| Dialogs, mobile sheet, lightbox | Fade + slide/scale keyed to Radix `data-state` | CSS `overlay`, `sheet-bottom`, `dialog-center` |
| Add to plan | Button turns to "Added" with a check, toast with the new remaining amount | CSS `anim-pop` |
| Budget progress, upload progress | Width transition on the real value | CSS `transition-[width]` |
| Theme change | 180 ms colour transition | `html.theme-transition` |
| Nav and tab indicator | Sliding pill | Motion `layoutId` |

Mostly CSS, because frame-driven JS entrance animations stalled in throttled or background tabs during testing and left content invisible. CSS animations are time-based and always finish.

**Reduced motion:** `@media (prefers-reduced-motion: reduce)` shortens every animation to near zero and removes transforms; Motion components honour the same setting. Numbers, navigation and forms never depend on animation.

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

See the table in [SOURCES.md](SOURCES.md) and the manifest in `apps/web/src/content/assets.ts`. Market photos use fixed aspect ratios with centred cropping, and they have width, height and alt text.
