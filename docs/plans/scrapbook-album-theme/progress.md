# Progress: Scrapbook album theme ("Het Fotoalbum")

<!-- Living log. Append newest entries at the top:
     ## YYYY-MM-DD
     - Did: <what changed> (<sha>)
     - Verified: <how>
     - Next: <what remains> / Blocked: <on what>
-->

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
