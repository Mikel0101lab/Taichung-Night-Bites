# Design notes

## Direction

The site should feel like a warm night market: a dark indigo sky, lantern amber, and chili red, with paper-cream cards on top for readability. It should feel like a field guide, not a delivery app. Typography is editorial, and the illustrations are original.

## Tokens (`apps/web/src/styles.css`, Tailwind v4 `@theme`)

| Token | Use |
|---|---|
| `night` (deep indigo) | Page background, header |
| `ink` | Body text on light surfaces |
| `paper` / `cream` | Cards, panels |
| `lantern` (amber) | Primary actions, focus ring, stars |
| `chili` (red) | Accents, errors, destructive actions |
| `jade` | Success, "Open now", "No peanuts listed" |
| `mist` | Muted text, borders |

Text and background pairs were chosen for WCAG AA contrast. Focus is always visible, as a 2 px lantern ring with an offset.

## Typography

- **Fraunces Variable** (self-hosted via `@fontsource-variable`) for display headings
- **DM Sans Variable** for body text and UI

Both are bundled with the site, so no font CDN request is made.

## Components (`apps/web/src/components`)

- `Layout.tsx`: header with a sliding active-link indicator, a mobile menu, the demo-data notice, and the footer
- `ui.tsx`: Button styles, `Reveal`, `Stars` / `StarInput`, `RatingBadge`, `EmptyState`, `ErrorState`, `Skeleton`, `ConfirmDialog` (Radix, focus returns to its trigger), `Field`, segmented tabs
- `DishCard.tsx`: dish card with price range, rating or "No reviews yet", and ingredient state
- `Art.tsx`: `FoodArt` (one generated SVG illustration per dish category) and `NightStreet` (hero scene)

## Motion

| Element | Effect | Implementation |
|---|---|---|
| Page change | 220 ms fade/rise | CSS `anim-page` |
| Hero text, cards | Fade-up, staggered | CSS `anim-fade-up` / `anim-rise` with delay |
| Sections below the fold | Reveal on scroll | `Reveal` (IntersectionObserver), content shown after 1.2 s regardless |
| Dialogs, drawer, sheet | Fade + slide/scale keyed to Radix `data-state` | CSS `overlay`, `sheet-right`, `sheet-bottom`, `dialog-center` |
| Nav and tab indicator | Sliding pill | Motion `layoutId` |
| Star input | Small spring on select | Motion |

**Why mostly CSS:** during testing, frame-driven JS entrance animations could stall in throttled or background tabs and leave content invisible. CSS animations are time-based and always finish. Motion is kept only where it adds something CSS cannot easily do (shared-layout indicators).

**Reduced motion:** `@media (prefers-reduced-motion: reduce)` removes transforms and shortens all animations to near zero, and Motion components honour the same setting. Nothing depends on animation to be understood.

## Accessibility checklist (implemented)

- Skip link, landmarks (`header`, `nav`, `main`, `footer`), one `h1` per page
- Every form field has a label. Errors are linked with `aria-describedby` and announced
- Star input is a radio group with text labels ("4 stars"), usable by keyboard
- Dialogs trap focus and return it to their trigger, and Escape closes them
- Ratings never use color alone: there is always a number and a text label
- Hit targets are at least 40 px. Layout works from 320 px wide

## Images and assets

No photographs are used. Every image is an original SVG drawn in code, so there are no licensing questions. The manifest is `apps/web/src/content/assets.ts`, which lists each asset, what it is, and its source ("original, generated in code"). To add real photos later, add files under `apps/web/public/images/`, record the license and author in the manifest, and give each one meaningful `alt` text.
