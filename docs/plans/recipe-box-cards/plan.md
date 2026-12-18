# Plan: Recipe box cards

## Goal

Make the `/recipes` grid something a visitor can click, and give it a look of its own. Today
`RecipeCard` renders no link at all — `page.tsx` does not wrap it either — so nothing on `/recipes`
navigates to the detail page the overhaul rebuilt. The recipe-detail-overhaul progress log noted it
on 2026-09-11 and left it out of scope. Underneath that, the card is a stock shadcn `Card` — square
media, title, description — and carries none of the four facts `getRecipes()` already fetches.

The owner chose the look through two interactive mockups: six directions first, then a twelve-way
configurator over the one picked. The result is a **recipe box**: each recipe is a handwritten
kitchen-form card, taped to the page, tilted slightly, that straightens and lifts when you point at
it.

Same data, same query, same route. This is a presentation change plus one link.

## Non-goals

- **Search, filter or sort.** `page.tsx` keeps its "can become a separate client component later"
  comment. The card is designed to survive a filtered grid — nothing in it depends on its
  neighbours except the tilt rhythm, which is positional and re-flows harmlessly.
- **A backdrop texture.** Cork, table, fridge and gingham were all drawn and declined (decision 10).
  The grid sits on the page background like every other page.
- **Wear.** No coffee rings, creases or dog-ears (decision 14).
- **Any schema or query change.** `getRecipes()` selects `*`, so `prep_minutes`, `cook_minutes`,
  `servings` and `difficulty` are already on every `RecipeListItem`. `RecipeCard` gains props, the
  query gains nothing.
- **A cover-less hero on the detail page.** Recipe-detail-overhaul decisions 12 and 16 stand: a
  saved recipe with no cover gets no hero there. This plan changes the grid only.
- **An edit path.** [Known issue 7](../../known-issues.md) still holds — the six pre-image recipes
  cannot gain a cover. What changes is what they look like while they wait.
- **The wizard's preview rail and the manage table.** Neither renders `RecipeCard`.

## Context

Read `CLAUDE.md` first. What is specific to this change:

- **`RecipeCard` is a server component and stays one.** Hover, tilt and focus are all CSS — there is
  no state, so there is no `"use client"`. Keep it that way; a client card would ship the whole grid
  to the browser for an effect CSS already does.
- **One of seven live recipes has a cover** at design time. The cover-less card is what most
  visitors see, so it was designed first, not as a fallback. Decision 15.
- **Every stored photo is a square the uploader cropped by hand.** Recipe-images decision 13 and
  [image-storage.md](../../image-storage.md) settle that the file _is_ the final framing; the card
  crops nothing. Every photo option that cropped (the plate pop-out, the round sticker) was declined
  for that reason.
- **`DifficultyBadge.tsx` is the one place difficulty colour is decided** — its own comment says so,
  and admin-create-wizard decision 4 is why the colours are dedicated tokens. The card's index tab is
  a different shape, so it reads the badge's map (`DIFFICULTY_STYLES`, now exported) rather than
  restating classes.
- **`formatMinutes` already exists twice** — in `RecipeArticle.tsx` and in its frozen copy
  `RecipeArticleCompact.tsx`. The card needs it too, so the article's copy is exported and imported;
  the compact copy stays as it is, per recipe-detail-overhaul decision 20.
- **The site has two fonts today** — Alan Sans through `next/font`, and the system serif and mono
  stacks. The mockups used Segoe Print for the handwriting, which only exists on Windows. Shipping
  the look needs a third, loaded through `next/font/google`. Decision 6.

## Approach

**The card is paper, not a UI panel.** It gets its own surface — five `--paper-*` tokens in
`app/globals.css`, defined for both themes — rather than `--card`. In light mode it is a cream form
written on in blue ballpoint; in dark mode it is a dark warm card with a pale blue pen, because a
light card would be the brightest object on a dark page. Decision 4.

**Kitchen-form layout, top to bottom:** inside a double inset frame, the square cover photo if
there is one; a small printed "RECIPE" label and the title in Kalam; the description on ruled lines;
then the facts. Title and description share a 30px line rhythm so the ruled background lines up
under the handwriting. The "RECIPE" label is `aria-hidden`: it is printed on every card, so reading
it out would repeat the same word before every title. Decision 3. **Amended 2026-12-18:** the
printed "From the kitchen of Chique" header that opened the card is gone, at the owner's request.

**Decoration sits on top, outside the flow.** A strip of washi tape at top centre in the brand
primary at roughly 60% opacity, striped, with jagged ends; an index tab sticking up from the
top-right edge carrying the difficulty word in that difficulty's colours. The tape is `aria-hidden`.
The tab is information, so it is real text and is read out. A recipe with no difficulty gets no tab.
Decisions 5 and 12.

**One link per card, stretched.** The title's `<Link>` is the only link; its `::after` covers the
card face, so every pixel of the face navigates but a screen reader announces only the title as the
link name. The tab and the tape's overhang sit outside the link's containing block, so a click on
the tab does nothing — accepted. Focus is shown on the card with `:has(a:focus-visible)` — it lifts
like a hover, and an ink ring appears just inside its edge — so a keyboard user sees the same target
a mouse user does. Decision 1.

**Arrangement and motion.** Cards tilt −0.8° / +0.7° / −0.3°, repeating by `nth-child` — subtler
than the −1.4° / +1.2° / −0.5° the owner saw, at the owner's request. On hover the card straightens,
lifts and scales slightly. Tailwind v4's `hover:` variant only applies on devices that can hover, so
a tap on a phone never leaves a card stuck lifted; `motion-reduce:` removes the transition. Decisions
8 and 9.

**No photo, no image block.** The slug-tinted letter tile is removed along with `tileColor`. A
cover-less card is a handwritten card with a bigger title and more lines of description. Grid rows
stretch, so every card in a row shares one height, and the ruled lines fill whatever space is left.
Decision 15 — it supersedes recipe-images decision 23.

The route there — six directions, then twelve choices with their declined options — is in
`decisions.md`.

## Components

- **`components/shared/RecipeCard.tsx`** — rewritten. Gains the link to `/recipes/<slug>`, the
  four facts (prep, cook, servings, difficulty), the paper layout, tape, tab, tilt and hover. Loses
  `tileColor` and its long FNV-1a comment. Stays a server component.
- **`app/recipes/page.tsx`** — passes the four extra fields through. Grid rows keep stretching,
  which is the grid default — **don't add `items-start`**, it is what makes decision 15 work — and
  the gap grows enough for the tape and tab to overhang without touching the row above.
  **Amended 2026-12-17:** columns are `auto-fill` at a 280px minimum, not breakpoints — 1, 2, 3,
  then 4 at full width. Three felt "very zoomed in" to the owner; the size was picked in
  [card-size-explorer.html](assets/card-size-explorer.html). The image `sizes` in `RecipeCard` is
  derived from that minimum and has to move with it.
- **`components/shared/DifficultyBadge.tsx`** — the colour map is exported as `DIFFICULTY_STYLES`.
  The badge itself is unchanged.
- **`components/shared/RecipeArticle.tsx`** — `formatMinutes` is exported. Nothing else.
- **`app/layout.tsx`** — loads Kalam (400 and 700, latin) through `next/font/google` as
  `--font-hand`, next to Alan Sans.
- **`app/globals.css`** — `--paper`, `--paper-ink`, `--paper-muted` and `--paper-accent` in
  `:root` and `.dark`, mapped into `@theme` as `--color-paper-*`; `--font-hand` mapped likewise.
  `--paper-rules` (amended 2026-12-18) is the ruled lines as an image, one per theme, and
  `@property --card-lift` drives the hover — decisions 4 and 9.

## Risks

- **The stretched link owns every click on the card.** Text inside it cannot be selected by
  dragging, and anything interactive added to the card later — a tag link, a save button — sits
  _under_ the overlay and is dead until it is given `relative` and a `z-index` above it. Nothing
  warns; it just stops responding.
- **The link covers the face, not the whole card.** Its `::after` anchors to the inner face div, so
  the difficulty tab and the tape's overhang are outside the link's containing block and a click on
  the tab does nothing. Accepted rather than fixed: the tab is a few pixels above a face that is
  all link. Decision 1.
- **Anything painted above the link's `::after` must be `pointer-events-none`.** The tape is drawn
  over the face, so without it the strip of card under the tape stops navigating — the first build
  had exactly that bug. Any future sticker, badge or stamp drawn on top of the face has the same trap. Decision 5.
- **Long unbroken titles overflow a phone column.** A Dutch compound has no break opportunity, so the
  title `h2` needs `wrap-break-word` and the `<article>` needs `min-w-0` — a grid item's default
  `min-width: auto` lets it grow past its track instead of letting the word wrap. Remove either and
  the card pushes out of the grid on a narrow screen.
- **An `outline` on the `<article>` is invisible.** The face is `relative`, so it paints after the
  article's own outline and covers it completely — the first focus ring shipped that way and only a
  browser pass caught it. Anything drawn "on the card" has to live on or inside the face.
- **Never transform the title `h2`.** A transform makes an element the containing block for its
  absolute descendants, so the Link's `::after` would cover the title instead of the face and the
  card would stop being clickable. (Amended 2026-12-18: the description's `translate-y-1.5` that
  sat beside this is gone — the lines moved up to the text instead, so nothing is transformed.)
- **Overhanging decoration needs room the grid has to give it.** The tape sits above the card's top
  edge, the tab above its right corner, and rotation pushes corners outward. A row gap sized for flat
  cards lets the tab of one row touch the card above, and any `overflow-hidden` ancestor clips them.
- **A lifted card must rise above its neighbours.** Without a `z-index` on hover the next card's
  tape draws over the one being pointed at.
- **The ruled lines only line up while the rhythm holds.** Title and description are on a 30px line
  height because the background is a 30px tile with its line at y=23, where the baselines fall.
  Change one font size without the other, or add padding between them that is not a multiple of
  30, and the handwriting floats between the rules.
- **Rows that mix a photo card with text-only cards stretch the text-only ones a long way.** At
  today's one cover in seven, that is one row; as covers arrive it becomes most rows. Ruled lines
  are what makes the extra height read as an unused card rather than a gap. Decision 15.
- **Dark mode is a different card.** The paper, ink and rules all flip. Verify with the toggle,
  not by trusting the light render.

## Open questions

None. The tilt values were the last open point, settled by the owner's "a bit more subtle"
(decision 8).

## Assets

- [card-size-explorer.html](assets/card-size-explorer.html) — the finished card at its real fonts
  (Kalam and Alan Sans embedded) and tokens. Choose a minimum card width, card scale, row stretching
  and lift, and see the column count and what sits above the fold at any screen width.

- [assets/card-options.html](assets/card-options.html) — the first mockup: today's card plus six
  directions (A Classic, B Immersive overlay, C Editorial, D Recipe box, E Horizontal list,
  F Plate pop-out), each with its sources, pros, cons and build cost, rendered against the site's
  real tokens in both themes with a None / Mixed / All covers toggle. Ends with a side-by-side table
  and the research it drew on. Option D was picked.
- [assets/recipe-box-configurator.html](assets/recipe-box-configurator.html) — the second mockup:
  option D taken apart into twelve decisions, each with every option drawn live, six presets, and a
  cost panel that flags what a combination breaks (a webfont, a crop, a touch problem). The owner's
  picks were exported from its "Your recipe box" box. **Its tilt is the pre-amendment −1.4° / +1.2°
  / −0.5°, and its Pen lettering is Segoe Print** — both differ from what ships; see decisions 6
  and 8.

Both are self-contained and work offline. The "photos" in them are SVG drawings, not real covers.
