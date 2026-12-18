# Progress: Recipe box cards

<!-- Living log. Append newest entries at the top:
     ## YYYY-MM-DD
     - Did: <what changed> (<sha>)
     - Verified: <how>
     - Next: <what remains> / Blocked: <on what>
-->

## 2026-12-18 — header removed, animation and ruled lines made crisp (uncommitted)

- **Did:** the owner reported the blur now showed during the hover animation, the lines "look a bit
  weird", and asked for the "From the kitchen of Chique" header to go. Zoomed renders found both:
  the compositor smeared the card mid-animation, and the tilted gradient rules broke into steps
  with the title floating 8px above its line. Hover now runs on `--card-lift` (decision 9), rules
  are the `--paper-rules` image with the line under the baselines (decision 4), the header and
  `COOK` are gone and the face's top padding is 24px (decision 3).
- **Verified:** production build, light and dark, 1440 wide: sharp at rest, mid-animation and
  hovered; 2.9px lift; keyboard focus lifts; a click in the empty lines still opens the recipe;
  no page errors. typecheck, lint, format clean.
- **Not updated:** `assets/card-size-explorer.html` still draws the header and the old rules. It
  was the tool for picking the size, which is done; it stays as that record.
- **Done:** committed as ecda5d7 and merged to `develop` and `main` on 2026-12-18 for
  production.

## 2026-12-17 — size picked, blur fixed (uncommitted)

- **Did:** the owner picked "min card width 280px (auto-fill) · scale 100% · rows stretch · lift
  3px". `page.tsx` grid is now `grid-cols-[repeat(auto-fill,minmax(min(100%,280px),1fr))]`, so
  4 columns of 284px at full width; `eager` covers the first 4 cards; the image `sizes` follows the
  new column breakpoints (640 / 952 / 1264). Plan amended.
- **Did:** the blur at rest. Cause: `drop-shadow` filter on a rotated card (decision 8 amendment).
  Swapped for `box-shadow`, measured sharp at rest and after a hover; the explorer asset updated to
  match.
- **Next:** browser pass on the real page, then commit.

## 2026-12-17 — owner feedback: subtler lift, card size open (uncommitted)

- **Did:** hover and focus lift cut to 3px and a 1.012 scale (was 6px and 1.025). Decision 9.
  Built `assets/card-size-explorer.html` — the card at its real fonts and tokens, with sliders
  for minimum card width (auto-fill columns) and card scale, row stretching, lift, screen width
  and a fold line — because three columns felt "very zoomed in" to the owner.
- **Explained, not a bug in this branch:** clicking a card on the owner's long-running
  `next dev` gave `WorkerExitError … code 3221225794` (`0xC0000142`, Windows failing to start the
  static-paths worker process). The same routes return 200 on a production build of this branch.
  A second dev server can't run alongside to confirm (`Another next dev server is already
running`), so restarting it is the test.
- **Next:** the owner picks a size in the explorer; apply it to `page.tsx` (and card scale to
  `RecipeCard`), then commit.

## 2026-12-17 — browser pass, fixes from it (uncommitted)

- **Did:** a headed-browser pass on a production build (`next start`), light and dark, 1440×900
  and 390×844. Fixed from it:
  - **The focus ring never rendered.** An `outline` on the `<article>` is painted under the
    `relative` face. It is now the face's `::after`: a 3px `--paper-ink` border just inside the
    edge, `pointer-events-none`. The focused card also lifts and straightens like a hover.
    Decision 1.
  - **Descriptions floated between the rules.** 14px text centred in a 30px band sat 6–8px above
    its line; `translate-y-1.5` sets it down onto it. See plan.md Risks on why the `h2` must never
    get the same treatment.
  - **Cover-less titles were barely bigger** (24px against 20px). They are now 26px.
  - **Light-theme tabs barely separated from the page.** The tab's border is now its own difficulty
    colour (`currentColor`) at 60% instead of the badge map's /30. The edge went from about 1.4:1
    to about 2.8:1.
  - **First-row photos load eagerly** (`eager={index < 3}`, `loading="eager"`). Next flagged the
    one cover as the LCP image.
- **Verified:** tilt −0.8° / +0.7° / −0.3°, hover straighten-and-lift, no clipping of tape or tab,
  Kalam loaded, both themes resolve every `--paper-*` token. Body clicks navigate, including with
  another card focused. The focus ring measures about 9.9:1 on cream and 9.3:1 on dark paper.
  `/recipes/<slug>` returns 200 on the production build. typecheck, lint, format:check and build
  all pass.
- **Seen, not changed:** a cover-less card in a row with a photo card stretches to that card's
  height, leaving about 12 empty ruled lines (deliberate, decision 15). The footer rows sit a few
  pixels apart because of the tilt. The mobile page is 466px wide at 390px because of the navbar's
  right-hand group, which predates this branch.
- **Next:** the owner's review, then commit.

## 2026-12-17 — implemented on `feat/recipe-box-cards` (uncommitted)

- **Did:** everything in `plan.md`'s Components list — `RecipeCard` rewritten as the kitchen-form
  card, `page.tsx` passing the four facts with stretched rows and a wider gap, `DIFFICULTY_STYLES`
  and `formatMinutes` exported, Kalam loaded as `--font-hand`, five `--paper-*` tokens in both
  themes. **Three fixes landed after the first build:**
  - **Light `--paper-accent` went from `oklch(0.62 0.16 56)` to `oklch(0.52 0.15 56)`.** 3.66:1
    failed on the 10px "Recipe" label; it is now 5.53:1. Decision 4.
  - **The washi tape got `pointer-events-none`.** It painted over the stretched link's `::after`
    and swallowed clicks on the strip of card beneath it. Decision 5.
  - **The title `h2` got `wrap-break-word` and the `<article>` `min-w-0`.** A long Dutch compound
    overflowed phone columns.
- **Accepted, not fixed:** the link's `::after` anchors to the inner face, so the difficulty tab is
  outside its containing block and a click on the tab does nothing. Decision 1.
- **Verified:** `npx tsc --noEmit`, `npm run lint`, `npm run format:check` and `npm run build` all
  pass. Four review bands ran over the diff — invariants, ux, correctness and hygiene — and these
  fixes and the doc corrections came out of them.
- **Next:** a browser pass on `/recipes` in both themes — a cover-less card, the one card with a
  cover, a recipe with no difficulty if one exists (no tab), `kipsate` (no servings), keyboard focus
  with Tab, and a narrow viewport where hover must not stick — then commit.

## 2026-12-17 — designed

- **Did:** designed through two mockups, both in `assets/`. The first put today's card beside six
  directions; the owner picked D, the recipe box. The second split D into twelve decisions and the
  owner chose each one, then asked for the tilt to be subtler — decision 8. Plan and decisions
  written; amendments added in place to recipe-images decision 23, admin-create-wizard decision 4
  (and its plan's Phase 2), and recipe-detail-overhaul's plan and decision 12, all pointing here;
  [known issue 7](../../known-issues.md) and [image-storage.md](../../image-storage.md)'s alt-text
  section brought up to date.
