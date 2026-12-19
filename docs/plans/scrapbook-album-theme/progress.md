# Progress: Scrapbook album theme ("Het Fotoalbum")

<!-- Living log. Append newest entries at the top:
     ## YYYY-MM-DD
     - Did: <what changed> (<sha>)
     - Verified: <how>
     - Next: <what remains> / Blocked: <on what>
-->

## 2026-12-19 (admin onto the kraft)

- Did: reversed the "admin stays plain" default at the owner's request — on plain cream, under the
  torn kraft-era navbar and footer, admin read as a different site, and the full-height tinted rail
  ended short of the footer. `app/admin/layout.tsx` no longer renders `<PlainPage />`; the shell is
  the public `max-w-7xl px-6` frame; the rail is a sticky white card (`bg-card`, its own height) so
  it has no bottom edge to align; pages dropped their own frame; the preview's status strip is a
  card. No decoration: admin shares the ground, not the kit. `/dev` still opts out. Also fixed the
  `/admin/manage` horizontal overflow noted below (`min-w-0` on the shell, a grid item of `<main>`).
- Verified: Playwright on /admin/manage, /admin/create, /admin/tags, /admin/preview/[slug] at 1430,
  /admin/manage dark and at 820 (no page overflow; the table scrolls in its card).

## 2026-12-19 (refinements)

- Did: committed the first build (d684948). Fixed the background vanishing on public pages after a
  visit to /admin: Next keeps a route you leave mounted inside a hidden `<Activity>`, so the
  `:has([data-plain-page])` rule kept matching; `components/scrapbook/PlainPage.tsx` now drops the
  marker in a layout-effect cleanup. Then built [decision 4](decisions.md): printed-strip navbar
  name; footer as a torn cream strip with the signed-off contents and a rubber-stamp logo; the
  ribbon replaced by tone-on-tone kraft stitches (`StitchedSeam`; `RibbonDivider` and the ribbon
  tokens deleted) with a tighter gap; the hero's back polaroid now a fixed `BACK_PHOTO` slot with a
  placeholder (the page no longer passes it a recipe); the login title as a strip on the card's
  edge; admin and /dev headers without bands, aligned to the rail through `AdminPageHeader`, and the
  navbar full-width there. The #1 card in the hand now loads eagerly: without the recipe photo in
  the hero it became the desktop LCP. `PEN_LINK` moved to `components/scrapbook/penLink.ts`, shared
  by navbar and footer; the footer's icon links got aria-labels.
- Verified: lint, typecheck, format:check, `npm run build`. Playwright: home light and dark, /login
  both themes, /admin/manage, /admin/create, /admin/tags, /dev (title top = rail row top = 88px,
  logo left = rail icon left = 12px), admin → public → Back/Forward keeps the right background, no
  horizontal overflow at 375px on /, /recipes, /login, no console warnings.
- Next: the owner's photo for `BACK_PHOTO` (then re-check the LCP, see the comment there).

## 2026-12-19

- Did: built the theme, uncommitted on `feat/scrapbook-album-theme`. Tokens and `.album-page` in
  `app/globals.css`; Fraunces as `--font-strip`; the kit in `components/scrapbook/` (Washi,
  PhotoCorners, Polaroid, PaperStrip, LinedScrap, LuggageTag, Sticker, PenMarks, RibbonDivider,
  `edges.ts`); the hero rebuilt as the album spread, with the #1 popular recipe as its second
  polaroid; a ribbon above `ChiquesHand`, whose copy column got the pen heading and a luggage-tag
  link (the fan untouched); a torn-paper navbar and squiggle footer; a paper-strip header on
  `/recipes`; a paper card on `/login`; `RECIPE_BAND_TINT` mixed with `transparent`. Light
  `--muted-foreground` darkened to `oklch(0.437 0.034 65)` site-wide: the old grey was 3.42:1 on
  kraft.
- Defaults taken for the Open questions: `/admin` and `/dev` stay plain (now via `data-plain-page`
  and `body:has()`, so their footer is plain too); dark mode keeps today's dark page with the paper
  pieces flipped to dark stock; Fraunces for the strips; notes in Dutch; `logo.png` kept.
- Verified: `lint`, `typecheck`, `format:check`, `npm run build` all pass. Playwright smoke at 1440
  and 360–414, light and dark: `/`, `/recipes`, `/recipes/[slug]`, `/login`, `/admin/manage`. No
  console warnings (the LCP warning was fixed with `loading="eager"` + `fetchPriority="high"`); no
  horizontal overflow on `/`, `/recipes`, `/login`; tab order and the luggage tag's focus ring
  checked; no decoration covers a link.
- Fixed during the smoke test: the navbar ran 22px past a 360px screen and squeezed the logo to a
  sliver (Dev link now `sm:` only, tighter links, `shrink-0`); the name's pink tape washed out the
  light pen in dark mode (`dark:opacity-40`); the footer sat on kraft under `/admin`.
- Next: the owner's look-over. Not from this branch, seen in the smoke: `/recipes/[slug]` overflows
  a phone when the title is one long word (46px, no `break-words`), and `/admin/manage` overflows
  at 375px.
