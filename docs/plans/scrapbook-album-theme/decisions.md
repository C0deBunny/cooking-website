# Decisions: Scrapbook album theme ("Het Fotoalbum")

## 1. The site becomes mama's handmade photo album

- **Date:** 2026-12-19
- **Considered:** ten broad themes in a first round: Houtstad (Paramaribo wooden houses), Pangi
  Patchwork, Night Market, Toko, Delfts Blauw, Rainforest Editorial, Riso Zine, Warung
  Chalkboard, Golden Hour, Seventies Kookboek ([assets/01](assets/01-ten-themes.html)) · then
  six scrapbook directions: **A Het Fotoalbum**, B De Receptenmap (ring binder), C Bloemen &
  Postzegels (pressed flowers and stamps), D Knip & Plak (cut and paste), E Feest Stickerboek
  (party sticker book), F Naad & Lint (stitch and ribbon) ([assets/02](assets/02-scrapbook-themes.html))
- **Chosen:** A, the photo album. Kraft pages, polaroids, washi tape, photo corners, round
  stickers, a satin ribbon with a bow, and notes in pen. The owner turned the whole first round
  down and steered toward how the owner's mother makes a cookbook herself: cut-outs, like a photo
  album, with stickers and ribbons. A is the most direct version of that.
- **Trade-off:** a decorated page is easy to overdo. The theme depends on restraint the earlier,
  plainer themes didn't need (plan, Risks).

## 2. The recipe card face stays as it is; the handmade feel grows around it

- **Date:** 2026-12-19
- **Considered:** keep today's card face unchanged · restyle the card per theme, as the scrapbook
  round drew it in C to F (the photo as a perforated stamp, pinking-shear edges, a white
  peel-off sticker border, a sewn running stitch)
- **Chosen:** keep it. The owner likes the current cards because they already look cut out and
  handwritten, and asked for that style to show _more_, not differently. A holds the card with
  tape, corners and clips and leaves the face alone.
- **Trade-off:** the page has to carry all the new character. The card face, and every
  sharpness and focus rule documented in `RecipeCardFace`, stays fixed.

## 3. The page is toned-down kraft, partly superseding recipe-box-cards decision 10

- **Date:** 2026-12-19
- **Considered:** kraft as first drawn (`#c9a479`, two layers of speckle) · cream album page ·
  **kraft, toned down** · a kraft cover framing a cream page · black album page · sage cardstock
  · dotted journal ([assets/03](assets/03-album-backgrounds.html))
- **Chosen:** kraft, toned down: `#e2d3bd` with faint crossed fibres instead of speckle. The
  owner liked theme A but found the first kraft jarring and its contrast wrong. Measured, the
  cream cards were 2.18× brighter than that page, so every card and polaroid flickered against
  it. This option keeps the cardboard feel at 1.39×, with text on the page at 9.15×.
- **Trade-off:** cream (1.12×) and the kraft-framed cream page were the suggested picks. Kraft is
  still the brand's own warm orange-brown family, so the orange, red and yellow accents compete a
  little more than they would on cream or sage. And recipe-box-cards decision 10 (an untextured
  page, with cork, planks, steel and gingham declined) no longer holds. Its seam objection is
  answered only while the texture covers whole pages, not a strip behind a grid.

## 4. Refinements after the first build

- **Date:** 2026-12-19
- **Considered:** 3–5 options for each of six things the owner flagged once the theme was live
  ([assets/04](assets/04-refinements.html)), then two follow-ups: a mixer for the footer
  ([assets/05](assets/05-footer-mix.html)) and muted dividers ([assets/06](assets/06-divider-muted.html)).
- **Chosen:**
  - **Navbar name:** a printed paper strip (04, 1 A), not Kalam on pink washi, whose stripes ran
    through the letters. Print for names, pen for notes and links.
  - **Footer:** A's cream strip, torn along the top, with D's contents centred: "Met liefde gemaakt,
    — Chiquetha ♥" in pen, the logo as a rubber stamp, the links in pen, the copyright. Picked in
    the mixer; header and footer now bookend the page.
  - **Divider between the hero and the fan:** running stitches in a darker kraft, tone-on-tone
    (06 C). The satin ribbon was the one glossy object on flat paper; red stitches (04, 3 B) were
    built and found too loud. The gap either side was tightened too.
  - **Second hero photo:** a fixed image, no longer the most visited recipe (04, 4 A). Same
    polaroid with corners, no caption; `BACK_PHOTO` in `heroSection.tsx` is null until the owner
    picks a photo, and a "foto volgt" placeholder holds the spot.
  - **Login title:** a printed strip across the card's top edge (04, 5 A), not 30px Kalam in
    link-blue.
  - **Admin headers:** no tinted band; every admin page uses `AdminPageHeader`, whose title shares
    a line with the rail's "Admin" row, and the navbar runs full-width under /admin so the logo
    sits over the rail (04, 6 B). /dev follows the same sizes.
- **Trade-off:** the hero ships with a placeholder until there is a photo. Rejected along the way:
  label-maker tape and logo-only for the name; an index card or kraft back-pocket for the footer;
  washi, pen doodle and twine dividers; a photo-booth strip or envelope for the second photo; a band
  or toolbar for admin.
