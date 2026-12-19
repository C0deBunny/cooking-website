# Decisions: Recipe box cards

## 1. One link per card, stretched over the whole card from the title

- **Date:** 2026-12-17
- **Considered:** wrapping the whole card in one `<a>` · an `onClick` with `router.push` on the
  card · the title's `<Link>` as the only link, with an `::after` stretched over the card
- **Chosen:** the stretched link. Every pixel of the card _face_ navigates, and a screen reader
  announces one link whose name is the title. Focus is shown on the card with
  `:has(a:focus-visible)` rather than around the title text, so a keyboard user sees the same target
  a mouse user does: the card lifts and straightens as on hover, and a 3px `--paper-ink` ring is
  drawn just inside its edge.
- **Amended 2026-12-17, after the browser pass:** the ring is the face's `::after`, not an
  `outline`. As an outline on the `<article>` it was painted _under_ the `relative` face and never
  showed; as an outline offset outside the card it ran straight through the difficulty tab; and in
  `--ring` grey it was about 2.4:1 on cream. The overlay is `pointer-events-none`, so it does not
  steal the stretched link's clicks.
- **Why not wrapping the card:** the link's accessible name becomes everything inside it — title,
  description, "From the kitchen of Chique", the time, the servings and the difficulty — read out as
  one long link on every card. The WordPress hover-reveal write-up the first mockup cites lands on
  the stretched link for this reason.
- **Why not `onClick`:** it is not a link. No middle-click, no "open in new tab", no prefetch, no
  status-bar URL, and keyboard users get nothing without extra work. It would also force the card
  to become a client component for a behaviour HTML has for free.
- **Trade-off:** the overlay owns every click. Text in the card cannot be drag-selected, and any
  interactive element added later is unreachable until it is lifted above the overlay with
  `relative` and a `z-index`. Nothing reports that; the element just stops responding.
- **Trade-off:** the `::after` anchors to the inner face, not the `<article>`, so the difficulty tab
  and the tape's overhang sit outside the link's containing block. A click on the tab does nothing.
  Accepted: the tab is a few pixels above a card whose whole face is a link.

## 2. Direction D, the recipe box, out of six

- **Date:** 2026-12-17
- **Considered:** A **Classic, polished** — today's card finished, with a frosted time chip, a meta
  row and a lift-and-zoom hover · B **Immersive overlay** — the photo is the card, white title over a
  scrim, description revealed on hover · C **Editorial** — no boxes, a big serif title, the newest
  recipe featured at double size · D **Recipe box** — paper index cards, washi tape, ruled lines,
  handwriting, a slight tilt · E **Horizontal list** — photo left, prep / cook / serves broken out
  right · F **Plate pop-out** — the dish on a round plate breaking out of the card's top
- **Chosen:** D. The owner: "it looks nice and creative." It suits a personal family-recipe site of
  Dutch home cooking better than anything that reads as a template, and the mockup's comparison
  rated it among the strongest with no covers — which is the real state of the grid.
- **Why not A:** the least distinctive; a well-made template. **B:** everything rides on photo
  quality, and at one cover in seven it becomes a wall of coloured posters; white text needs a scrim
  over every image, and touch needs a hover fallback. **C:** the double-size feature only tiles at
  some counts and gets awkward the moment a filter lands; the serif is whatever the OS has. **E:**
  the most scannable and the least appetising — the photo is smallest there, and phones lose the
  description. **F:** crops every square to a circle, which breaks recipe-images decision 13, and its
  overhang needs a row gap big enough to push recipes below the fold.
- **Trade-off:** the option easiest to tip into kitsch, and the one with the most custom CSS. The
  configurator (decisions 3–15) was built to steer the first risk; the second is accepted.

## 3. Card stock: the kitchen form

- **Date:** 2026-12-17
- **Considered:** index card — ruled lines under a red top rule, the original D · Polaroid — a thick
  white lip, caption underneath · kraft paper · a notebook page with perforations · a library card
  with a typed call number and a punch hole · a kitchen form — printed "From the kitchen of Chique"
  with fill-in lines
- **Chosen:** the kitchen form: a printed header, a double inset frame, a small printed "RECIPE"
  label before the handwritten title, and ruled lines on a 30px rhythm under title and description.
  It is the only stock that names the cook, which is the most personal thing the card can say on a
  one-owner site.
- **Why not Polaroid or the library card:** both stay light in dark mode because they are physical
  objects — and would be the brightest thing on a dark page. **Kraft:** ink has the least contrast
  there. **Notebook:** reads as a quick scribble rather than a recipe worth keeping. **Index card:**
  the original D; the form keeps its ruled lines and adds whose kitchen it is.
- **Trade-off:** the header names one cook, from a `COOK` constant in `RecipeCard.tsx`. Fine for a
  one-owner site; it would need to come from the data if recipes ever had different authors.
- **Amended 2026-12-18: the header is removed, at the owner's request** — "remove the 'from the
  kitchen of chique' part from all cards". The frame, the "RECIPE" label and the ruled lines stay,
  so it is still a form, just an unsigned one; `COOK` went with it. The face's top padding grew from
  14px to 24px, because the tape hangs 15px into the card and the header had been what sat under it.

## 4. The paper gets five tokens of its own, dark in dark mode

- **Date:** 2026-12-17
- **Considered:** reuse `--card`, `--foreground` and `--muted-foreground` · raw oklch values in the
  component · dedicated tokens in `app/globals.css`, for both themes
- **Chosen:** dedicated tokens — `--paper` (the stock), `--paper-ink` (the ballpoint),
  `--paper-muted` (printed secondary text), `--paper-rule` (the ruled lines and frame) and
  `--paper-accent` (the "RECIPE" label and frame accent), each mapped to `--color-paper-*` so they
  are ordinary Tailwind utilities. Light is a cream form; dark is a dark warm card with a pale blue
  pen. `--paper-accent` is deliberately darker than `--primary` in light, which is too pale to read
  as small text on cream. The first build's value, `oklch(0.62 0.16 56)`, measured 3.66:1 against
  the paper, which fails on the 10px "Recipe" label. It ships at
  `oklch(0.52 0.15 56)`, 5.53:1.
- **Why not `--card`:** the card is a written-on object, not a UI panel, and it has to move
  independently — restyling every `Card` on the site should not recolour a recipe card. Same
  reasoning as admin-create-wizard decision 4 for difficulty.
- **Why not raw colours:** `CLAUDE.md` says semantic tokens, and raw colours cannot follow the theme
  toggle without a `dark:` twin on every one.
- **Trade-off:** five more tokens in a file that already carries six difficulty tokens.
- **Amended 2026-12-18: `--paper-rule` became `--paper-rules`, an image.** The ruled lines were a
  `repeating-linear-gradient`; on a tilted card its hard stops are not antialiased, and the owner
  saw each line break into staggered steps. The token is now a 4×30 SVG tile per theme, which the
  browser resamples into a clean slanted line. Its colour lives inside the URL, so it can no longer
  be a `--color-*` utility. The line also moved from y=29 to y=23, under the baselines, which let the
  description's `translate-y-1.5` go — title and description used to sit differently on the paper.

## 5. Held by one strip of washi tape, in the brand colour

- **Date:** 2026-12-17
- **Considered:** nothing · washi tape, one strip top centre · corner tape across both top corners ·
  a push pin · a paper clip · a fridge magnet · photo corners on the image
- **Chosen:** washi tape — `--primary` at roughly 60% opacity, white diagonal stripes, jagged ends,
  rotated a few degrees. Decoration only: `aria-hidden`, and it never catches a click — because it
  is `pointer-events-none`. Without that, the tape paints above the stretched link's `::after` and
  swallows the click on the strip of card it covers.
- **Why not the others:** pin and magnet were drawn to pair with cork and fridge backdrops, which
  decision 10 declines. The paper clip belongs with the library card. Photo corners hold the photo,
  not the card — and with one cover in seven there is almost never a photo to hold. Corner tape
  frames more but doubles the decoration on every card. Nothing at all loses the one element that
  says "stuck down by hand".
- **Trade-off:** one colour on every card. The "tape colour" difficulty option would have used it to
  carry difficulty, and decision 12 declines that.

## 6. Pen lettering, shipped as Kalam through `next/font`

- **Date:** 2026-12-17
- **Considered:** pen (ballpoint print) · joined script · felt-tip marker · typewriter · label maker ·
  italic cookbook serif. Then, for the chosen pen: the mockup's system stack as-is
  (`"Segoe Print", "Bradley Hand", "Comic Sans MS", cursive`) · a Google handwriting face loaded with
  `next/font/google`
- **Chosen:** pen, as Kalam 400 and 700, latin subset, exposed as `--font-hand` beside Alan Sans in
  `app/layout.tsx`. Kalam is an upright print hand rather than a joined script, so it keeps the
  legibility the owner approved in Segoe Print, and it has a real bold for the title weight.
- **Why not the system stack:** Segoe Print exists only on Windows. On a Mac the stack lands on
  Bradley Hand, elsewhere on whatever the platform calls `cursive` — several different cards for one
  design, only one of them the one the owner chose. The configurator flagged it on every hand option.
- **Why not script:** charming, but long Dutch titles — "Hutspot met Klapstuk" — get hard to read at
  a glance. **Marker:** loud. **Typewriter and label maker:** belong with the library card; the label
  maker also wraps long titles into two strips. **Serif:** a printed cookbook, not a handwritten card.
- **Trade-off:** a second webfont on the site. Only titles use it, and `next/font` self-hosts it, so
  there is no third-party request.

## 7. The photo, clean: the uploader's square, untouched

- **Date:** 2026-12-17
- **Considered:** clean · vintage print — sepia, grain, vignette · a smaller taped snapshot · a
  perforated postage stamp with a postmark · a riso duotone in brand orange · a round sticker
- **Chosen:** clean — the square at full card width, `alt=""`, no filter. Recipe-images decision 13
  holds: the stored file is the final framing, and the card crops nothing. The accessible name is the
  title directly below it, so `alt=""` is right here for the same reason it is in the article.
- **Why not the filters:** vintage dulls the greens in kale and peas; riso throws away the food's
  colour entirely. A recipe photo's job is appetite. **Snapshot and stamp:** keep the square but
  show it smaller, inside a frame. **Sticker:** crops every square to a circle, which breaks decision
  13 outright.
- **Trade-off:** the photo is the one thing on the card with no "paper" treatment.

## 8. A gentle tilt, subtler than the mockup drew it

- **Date:** 2026-12-17
- **Considered:** a neat, straight grid · a gentle tilt repeating by position · seeded random tilt
  and offset per recipe · a stacked deck with cards peeking behind each one. Then, for the tilt: the
  drawn −1.4° / +1.2° / −0.5° · something smaller
- **Chosen:** the gentle tilt at **−0.8° / +0.7° / −0.3°**, repeating by `nth-child(3n+…)`. The owner
  picked the tilt and asked for it "a bit more subtle than it is now"; each value is a little over
  half the drawn one, which keeps the left-right-nearly-straight rhythm while reading as hand-placed
  rather than tossed.
- **Why not scattered:** charming at six cards, messy at forty, and offsets mean measuring overhang
  on every side. **Stacked:** triples the paper per recipe. **Neat:** leaves the paper to carry all
  of the personality on its own.
- **Trade-off:** the pattern is predictable — every third card is the nearly-straight one. And it is
  positional, not per recipe, so a recipe's tilt changes as recipes are added above it. Both
  accepted; a per-slug tilt is what "scattered" was.
- **Amended 2026-12-17: the shadow had to change for the tilt to stay sharp.** The owner saw cards
  "kinda blurry, sharp when I hover". The first build's shadow was `filter: drop-shadow`, and a
  filter on a rotated element makes the browser paint it flat and rotate the bitmap — resampled,
  so soft — until hover sets the rotation to 0. Measured on the 1× screen: edge sharpness 771 with
  the filter, 1312 with `box-shadow`, 1370 with no tilt at all. The card is now `rounded-[4px]` with
  a `box-shadow`. Nothing is lost: the tab sits behind the face and the tape is decoration, so a
  silhouette-following shadow bought nothing. Also from that day: the grid is four columns wide,
  so the three-step tilt now runs diagonally down the grid instead of in columns.

## 9. On hover: straighten and lift, on hover-capable devices only

- **Date:** 2026-12-17
- **Considered:** straighten and lift · a 3D flip showing the description on the back · spotlight —
  lift one, fade the rest · swing on the fastener · peel the corner to reveal "open"
- **Chosen:** straighten, lift and scale slightly, rising above its neighbours. Tailwind v4 compiles
  `hover:` inside `@media (hover: hover)`, so a tap on a phone never leaves a card stuck lifted.
  `motion-reduce:` removes the transition; the tilt itself is static and stays.
- **Why not flip:** it hides the description and facts on the back, and phones have no hover — touch
  users would never see them, and a tap-to-flip control would fight the stretched link for the tap.
  **Spotlight:** greys out every recipe you are not pointing at. **Swing:** drawn for a pin or a
  magnet to swing from.
  **Peel:** quietly inviting, but the dog-ear is a wear effect decision 14 declines.
- **Trade-off:** the calmest option — the hover confirms the card is clickable rather than
  rewarding the pointer.
- **Amended 2026-12-17, at the owner's request:** subtler. The lift is 3px and the scale 1.012
  (first build: 6px and 1.025), with a matching softer hover shadow. Focus uses the same lift. The
  size explorer in `assets/card-size-explorer.html` lets the owner compare 6px, 3px, 2px and
  straighten-only side by side.
- **Amended 2026-12-18: the hover animates one custom property, not the transform.** After the
  shadow fix (decision 8) the owner saw the blur move into the animation. Transitions of `rotate`,
  `translate` and `scale` go to the compositor, which animates a snapshot of the tilted card and
  smears it for the whole 400ms. The card now derives all three from `--card-lift`, registered with
  `@property` in `globals.css` and transitioned from 0 to 1; a custom property animates on the main
  thread and repaints crisply each frame. Measured edge sharpness at rest, mid-animation and hovered:
  2131 / 2175 / 2059 — the middle frame was visibly smeared before. Same values: 3px, 1.012.

## 10. Backdrop: the page, untextured

- **Date:** 2026-12-17
- **Considered:** the site's own background · a framed cork board · kitchen-table planks · brushed
  fridge steel · red gingham
- **Chosen:** the page. The cards are the only object.
- **Why not the textures:** each replaces the background behind the grid only, so the header band
  above stays on site tokens and the seam between them needs designing. Gingham is the loudest thing
  in the configurator; kraft or cork-coloured cards disappear into cork.
- **Trade-off:** less scene-setting. The card has to carry the theme by itself.
- **Partly superseded** by [scrapbook-album-theme decision 3](../scrapbook-album-theme/decisions.md):
  the public pages are now a toned-down kraft. The seam objection above is met by texturing the
  whole page, header band included, rather than the grid alone.

## 11. Facts as an icon row: total time and servings

- **Date:** 2026-12-17
- **Considered:** clock and people icons · a scribbled "≈ 45 min · for 4" with a swoosh · a fill-in
  form with PREP / COOK / SERVES labels · one typewritten line
- **Chosen:** the icon row — a lucide clock with the total, lucide people with servings. **Total only
  when both prep and cook are set and their sum is above zero**, matching the detail page's stat
  bar; the mockup added whichever existed, which would let a card claim "15 min" for a recipe
  whose cook time is simply missing. A fact with no value is left out, never dashed — recipe-detail-overhaul decision 17's reasoning: a
  visitor cannot fill the gap. Times format through `formatMinutes`, now exported from
  `RecipeArticle.tsx` rather than copied a third time, so the grid and the article cannot disagree
  about how "1 h 30" reads.
- **Why not the others:** the scribbled note is warm but slow to read; the fill-in form prints
  em-dashes into every empty field; the typed line belongs with the library card.
- **Trade-off:** prep and cook are not shown separately. The detail page has both.

## 12. Difficulty as an index tab — reversing the "declined" note in admin-create-wizard decision 4

- **Date:** 2026-12-17
- **Considered:** the site's difficulty pill · a grungy rubber stamp over the photo corner · one to
  three wooden spoons · the tape coloured by difficulty · a divider tab sticking up from the card
- **Chosen:** the index tab, at the card's top-right edge, coloured from `DifficultyBadge`'s map —
  exported as `DIFFICULTY_STYLES` so the tab and the pill read one table. `DifficultyBadge` stays the
  one place difficulty colour is decided; the tab is a different shape, not a different decision.
  The word is real text and is read out — unlike the tape, it is information. Not rendered when
  difficulty is null.
- **This reverses admin-create-wizard decision 4's "also considered and declined: `RecipeCard`".**
  That note declined difficulty on the card because it would be _new information_ on the public
  list rather than a restyle. It is new information, deliberately — the configurator offered every
  fact the query already fetched, and the owner kept difficulty.
- **Why not the pill:** consistent, and the least crafty; it reads as UI on a paper card. **Stamp:**
  sits over the photo, which most cards do not have. **Spoons:** an image that needs a hidden label,
  and three glyphs nobody designed. **Tape colour:** spends the one decoration on data, and ties
  difficulty to the fastener so the two can no longer change independently.
- **Trade-off:** the tab overhangs the card's top edge, so the grid's row gap has to make room for
  it, and on a tilted card it tilts too.

## 13. Blue ballpoint ink

- **Date:** 2026-12-17
- **Considered:** blue ballpoint · black · brand orange · pencil · red
- **Chosen:** blue ballpoint, as `--paper-ink` — a deep blue on cream, a pale blue on dark paper.
  The classic recipe-card pen.
- **Why not the others:** black is the neutral choice, on a card designed not to be neutral.
  Orange turns brown on cream and peach on dark, and competes with the tape and the accent. Pencil
  is the lowest contrast of the five. Red was drawn for gingham.
- **Trade-off:** blue is the one colour on the card from outside the site's palette.

## 14. Pristine — no wear

- **Date:** 2026-12-17
- **Considered:** pristine · loved — yellowed edges and a coffee ring or grease spot seeded by slug ·
  well-worn — loved plus a folded corner and a crease
- **Chosen:** pristine.
- **Why not wear:** the most visual noise per card, and it is the effect most likely to push the
  whole design into kitsch (decision 2's risk).
- **Trade-off:** the cards look new rather than handed down.

## 15. No cover, no image block: text only — superseding recipe-images decision 23

- **Date:** 2026-12-17
- **Considered:** today's slug-tinted letter tile, with the letter in the handwriting · the same tile
  with a faint doodle wallpaper · a hand-drawn ink doodle per slug · no image block at all
- **Chosen:** text only. A cover-less card is a pure handwritten card — header, a larger title, the
  description on ruled lines, the facts. `tileColor` and its comment are deleted from
  `RecipeCard.tsx`. Grid rows stretch, so every card in a row shares one height, and the ruled lines
  fill whatever space the card has left.
- **This supersedes recipe-images decision 23**, which chose the tile. Its three arguments, against
  this design: _a dashed placeholder announces a gap_ — still avoided; nothing stands in for a photo,
  the card is complete as a written card. _Omitting the media leaves the grid ragged_ — answered by
  stretched rows and ruled lines, which make a taller card read as an unused card rather than a hole.
  _The tile looks intentional_ — it did on a stock card; on paper it is a coloured block pretending
  to be a photo, and with six of seven recipes cover-less it was most of what a visitor saw.
- **Why not the doodle:** the strongest alternative, and it still invents an image for every recipe
  that has none — seven glyphs picked by hash, the same "colour derivation nobody asked for" that
  decision 23 already named as its own cost.
- **Trade-off:** a row that mixes one photo card with text-only cards stretches the text-only ones a
  long way, and across rows heights differ. At today's one cover in seven that is one row. Known
  issue 7 — no edit path, so the six pre-image recipes stay cover-less — now means "permanently text
  only" rather than "permanently a tile".
