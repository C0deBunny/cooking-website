# Plan: Scrapbook album theme ("Het Fotoalbum")

## Goal

Make the public site look like a cookbook made by hand, the way the owner's mother makes hers: a
photo album, built from cut-outs, tape, stickers and ribbon, written in by hand. The owner likes today's recipe cards
precisely because they already read that way (a cut-out kitchen form, written on in blue ballpoint)
and wants that handmade style to show across the whole page, not just inside the cards.

The look was chosen through three interactive galleries (see Assets): ten broad themes, then six
scrapbook directions built around the existing card, then seven page backgrounds for the winner. The
result is **theme A, "Het Fotoalbum"**, on a **toned-down kraft page**. See
[decisions.md](decisions.md).

This is a presentation change. No data, query, route or behaviour changes.

## Non-goals

- **Changing the recipe card face.** `RecipeCardFace` (paper, double frame, ruled lines, Kalam
  title, difficulty tab) stays exactly as it is ([decision 2](decisions.md)). The album is built
  _around_ it.
- **Changing how the hand or the grid hold their cards.** `ChiquesHand`'s fan, lift and swipe row,
  and `RecipeCard`'s tilt, hover and single strip of tape, keep every load-bearing rule written in
  their headers. home-popular-recipes decision 2 (no washi tape on the hand's cards) stands.
- **Wear.** No coffee rings, grease spots or creases. recipe-box-cards decision 14 stands; the
  album is handmade, not worn out.
- **`/recipes` search and filter, and anything server-side.** No query, schema or caching changes.
- **The shadcn primitives in `components/ui/`.** They are generated. The album dresses the page
  around them; it does not edit them.
- **Admin, unless decided otherwise.** See Open questions. The default is that `/admin` and `/dev`
  keep today's plain tokens.

## Context

Read `CLAUDE.md` first; its Conventions, Caching & rendering and Layout sections all apply. What is
specific to this change:

- **The home page is a hero plus `ChiquesHand`**, the five most-visited recipes fanned like playing
  cards (`app/_components/ChiquesHand.tsx`, plan `docs/plans/home-popular-recipes/`). The mockups
  in Assets draw a row of three cards as a stand-in. **The real page keeps the hand.** The mockup's
  per-card decorations (photo corners, paper clip, stickers on a card) are ideas for the `/recipes`
  grid at most, and only within the rules below.
- **The cards have strict sharpness rules.** `RecipeCardFace`, `RecipeCard` and `ChiquesHand`
  each explain why: no `filter` and no `scale()` on or above a tilted card, `box-shadow` only, and
  hover animated through the registered `--card-lift`, `--hand-lift` and `--hand-lean` properties,
  never through `transform` transitions. **A sticker with a `drop-shadow` filter placed on a card
  breaks this, and nothing reports it.** It only shows as soft text on a tilted card.
- **Decorations must be inert.** `RecipeCard`'s washi tape is the pattern: `aria-hidden`,
  `pointer-events-none`, and painted above the stretched link only if it is click-through.
  Anything that sits over a card would otherwise swallow taps on the link under it.
- **Placement is fixed, never random.** `Math.random` and `Date.now` abort the prerender
  (CLAUDE.md, Caching & rendering). `ChiquesHand`'s `WOBBLE` table is the pattern: hand-placed
  values per slot.
- **Everything here is CSS and SVG, with no client components.** The hand and the grid are server
  components with no `"use client"` boundary, and the decorations add no state, so they should not
  need one either.
- **Kalam is already loaded** through `next/font` as `--font-hand` (`app/layout.tsx`). It is the
  "pen" for every handwritten note. The headline paper strips need a printed face; the mockup used
  Georgia as a stand-in (Open questions).
- **Tokens live in `app/globals.css`**, and CLAUDE.md asks for semantic tokens over raw colours.
  The paper already has its own token family (`--paper`, `--paper-ink`, `--paper-rules`, …,
  recipe-box-cards decision 4); the album needs one for the page in the same spirit.
- **This partly reverses an earlier decision.** recipe-box-cards decision 10 chose an untextured
  page and declined cork, planks, steel and gingham. Its main objection was that a texture behind
  the grid only would need a designed seam with the header band above it. Here the texture is the
  whole page, so there is no seam, but that only holds if every public page gets it
  ([decision 3](decisions.md)).

## Approach

**Tokens first, decorations second, the cards untouched.**

The page becomes kraft through a small set of new tokens rather than by repointing `--background`.
`--background` also paints admin, `/dev`, popovers and every shadcn surface, and a mid-tone kraft
under a dropdown or an input is not wanted. The new tokens, with values taken from the chosen
mockup (`assets/03-album-backgrounds.html`, option 2; convert them to the oklch the file already
uses):

| Token (suggested name) | Value                                                                                                                                                                   | What it is                                                             |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `--album-page`         | `#e2d3bd`                                                                                                                                                               | the kraft, lighter and greyer than first drawn                         |
| `--album-texture`      | `repeating-linear-gradient(78deg, rgb(120 85 40/.045) 0 1px, transparent 1px 7px), repeating-linear-gradient(-66deg, rgb(255 255 255/.12) 0 1px, transparent 1px 11px)` | faint crossed fibres, replacing the speckle                            |
| `--album-ink`          | `#3a2c20`                                                                                                                                                               | anything written straight on the page: section titles, "all recipes →" |
| `--album-pen`          | `#1f2f7a`                                                                                                                                                               | handwritten notes on the page, a deeper ballpoint than `--paper-ink`   |
| `--album-shadow`       | `rgb(80 55 25/.28)` and a softer `/.17`                                                                                                                                 | warm shadows; neutral black looks dirty on kraft                       |

Measured on the mockup: the cream cards are 1.39× brighter than this page (the kraft as first drawn
was 2.18×, which is what made it jarring), and `--album-ink` on the page is 9.15×, well above the
4.5× minimum. Keep both roughly there when converting.

How the tokens reach the public pages only is an implementation choice. Root layout renders the
navbar, `<main>` and the footer for every route, admin included. Options include a class on
`<body>` that `app/admin/layout.tsx` and `app/dev/` reset for their own region, or a route group for
the public pages. A route group moves files, so weigh that churn. Whatever is chosen, admin must not
turn kraft by accident.

**Decorations are a small kit of server components**, each inert (`aria-hidden`,
`pointer-events-none`) and positioned by the caller. The set the mockup uses:

- **Washi tape**: the patterned strip with zigzag ends. `RecipeCard` already draws one inline;
  extract it, or at least match it, so there is one tape.
- **Photo corners**: four black triangles over an image's corners.
- **Polaroid**: a white frame with a deep bottom edge and a Kalam caption.
- **Paper strip**: a cream strip of printed type, slightly rotated. The hero headline is two of
  these.
- **Lined scrap**: a torn piece of lined notebook paper holding a short handwritten paragraph.
- **Luggage tag**: the primary call to action as a kraft tag with a punched hole. It is a real
  link, so it is the one "decoration" that is _not_ inert and needs a visible focus style.
- **Round sticker** and **SVG stickers** (heart, star). Their shadows are drawn into the SVG or
  use `box-shadow`, never `filter: drop-shadow()`, so they can sit near a tilted card.
- **Pen note with arrow**: Kalam text plus a hand-drawn SVG arrow ("dat ben ik!").
- **Satin ribbon with bow**: the section divider between hero and hand.
- **Pen squiggle**: an SVG underline under section titles.

Torn edges are `clip-path` polygons. The mockups generate them from a seeded function. In the app
they should be **fixed polygon strings** written into the component, because a seeded generator at
render time buys nothing and a random one breaks the prerender. `clip-path` also clips the element's
own `box-shadow` and `outline`, so a torn piece gets its shadow from a wrapper, and nothing focusable
is torn.

**Where they go**, in priority order (if the page starts to feel busy, stop at the end of a line,
not halfway through one):

1. **The page**: kraft plus fibres, everywhere public.
2. **The navbar**: a cream paper strip with a torn bottom edge over the kraft; the active link
   circled in pen.
3. **The home hero** (`heroSection.tsx`), rebuilt as the mockup draws it: a typed label, the
   headline on two paper strips with "love" in red Kalam, the paragraph on a lined scrap, the
   luggage-tag call to action plus a "100+ recipes" sticker; on the right, the portrait as a taped
   polaroid over a second, tilted polaroid with photo corners, a pen note and arrow, and a sticker
   or two.
4. **The divider and section titles**: the satin ribbon with its bow between the hero and the hand;
   section titles in Kalam with the pen squiggle.
5. **The other public pages**: the same page, nav and title treatment; per-page decorations only
   where one earns its place.
6. **The footer**: the page continues under it; at most a second torn paper strip.

The mockups put a decoration on each of the three cards. On the hand, don't; on the grid, at most
one quiet extra per card, and only after the page itself is done.

## Components

- **`app/globals.css`**: the `--album-*` tokens and their Tailwind `@theme` aliases, the fibre
  texture, and their dark values once the dark mode is decided. Comment them the way the paper
  tokens are commented: why each exists and what it must not be reused for.
- **Public-page scoping**: wherever the implementation applies the album tokens (see Approach), plus
  the opt-out for `app/admin/layout.tsx` and `app/dev/`.
- **`components/feature/layout/navbar/Navbar.tsx` and `Navigators.tsx`**: the paper strip and pen
  styling. Navbar's `h-16` is load-bearing (three things measure from it); a torn edge must not
  change the header's height.
- **`components/feature/hero/heroSection.tsx`**: rebuilt as described. It is the biggest single
  change. It keeps `/frontPicture.jpg` and its `priority` (it is the LCP).
- **A new folder for the decoration kit**, for example `components/scrapbook/`. These pieces are
  cross-route by nature, which is what CLAUDE.md's Layout target reserves `components/` for. Name
  the files in PascalCase.
- **`app/_components/ChiquesHand.tsx`**: the section's title and copy restyled for the album. The
  fan, the lift and the swipe row do not change.
- **`components/shared/RecipeCard.tsx`**: unchanged, unless its inline washi tape moves into the
  kit as the shared tape.
- **`components/feature/layout/footer/Footer.tsx`**: a light restyle.
- **`app/recipes/` and `app/recipes/[slug]/`**: the page shell's tinted header band (CLAUDE.md
  Conventions) probably gives way to the album treatment here. This depends on the scope question.
- **Docs**: add a one-line "partly superseded by scrapbook-album-theme decision 3" pointer under
  recipe-box-cards decision 10 (don't renumber or rewrite it), and update CLAUDE.md's page shell
  line if the header band changes.

## Risks

- **Kitsch and clutter.** The theme lives or dies on restraint. Mitigated by the priority order
  above and by keeping the cards plain. If a screen has more than a handful of decorations in view,
  remove some.
- **Blurring the cards.** A `filter` on or above a tilted card makes the browser paint it flat and
  resample it, and the text goes soft at rest. Mitigated by the "no `filter`" rule for anything
  near a card. Verify by looking at a tilted card's title at 100% zoom before and after.
- **Swallowed clicks.** A decoration over a card's stretched link eats taps. Mitigated by
  `pointer-events-none` on every inert piece. Test by clicking through each decoration.
- **Admin turning kraft.** It shares the root layout, the navbar and the footer. Mitigated by
  scoping the album tokens rather than editing `--background`. Check `/admin/manage`, the wizard
  and `/dev` after the change.
- **Contrast drifting during conversion.** Re-measure page-vs-card (about 1.4×) and ink-vs-page
  (at least 4.5×) after converting to oklch, and again for the dark values.
- **Prerender failures.** Any randomness in placement aborts the build. Mitigated by hand-placed
  values. `npm run build` is the check; `npm run dev` won't catch it.
- **Torn edges clipping focus rings.** Only inert pieces get torn; the luggage tag (a link) keeps a
  focus style that is not clipped.

## Open questions

- **Dark mode.** The black album page written on in white gel pen was suggested (option 4 in
  `assets/03-album-backgrounds.html`) but not decided. Until it is, the dark theme should keep
  today's `.dark` tokens rather than get a half-made kraft-in-the-dark.
- **Scope.** Which public routes get the album: home only, or also `/recipes`, recipe detail and
  `/login`? Does admin stay plain? (The default assumed above: all public routes, admin and `/dev`
  plain.) Note that recipe-box-cards decision 10's seam objection returns if only some pages are
  kraft.
- **Real materials or drawn ones.** Scans or photos of the real cookbook's tape, stickers, paper and
  handwriting would be more authentic than CSS. If they exist, they change how the kit is built
  (images rather than gradients), so decide before building it.
- **The headline strip typeface.** The mockup used Georgia as a stand-in. Pick a web font to load
  through `next/font`.
- **Language of the handwritten notes.** The site copy is English; the mockup's notes are Dutch
  ("dat ben ik!", "pom, verjaardag '19"). Mixed, all English, or all Dutch?
- **The second hero photo.** The polaroid stack needs another image besides `/frontPicture.jpg`.
- **The logo.** Keep `/logo.png` in the navbar, or switch to the mockup's handwritten name on a
  strip of washi tape?

## Assets

- [01-ten-themes.html](assets/01-ten-themes.html): the first round, ten broad themes beside today's
  look. All were turned down in favour of the handmade direction.
- [02-scrapbook-themes.html](assets/02-scrapbook-themes.html): six scrapbook directions (A–F), all
  built around today's card. **A, "Het Fotoalbum", was chosen.**
- [03-album-backgrounds.html](assets/03-album-backgrounds.html): theme A on seven page backgrounds,
  with contrast measurements. **Option 2, "Kraft, toned down", was chosen.** This is the mockup to
  build from.
- [04-refinements.html](assets/04-refinements.html): after the first build, 3–5 options each for the
  navbar name, footer, the ribbon's replacement, the second hero photo, the login title and admin
  header alignment. Decided in [decision 4](decisions.md).
- [05-footer-mix.html](assets/05-footer-mix.html): interactive mixer for footers A and D. The
  owner picked cream strip, centred stack, rubber stamp, Dutch sign-off, pen links.
- [06-divider-muted.html](assets/06-divider-muted.html): muted dividers between the hero and the
  fan, after the red stitches were too loud. C, tone-on-tone stitches, was picked.
