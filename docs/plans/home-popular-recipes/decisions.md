# Decisions: Home — popular recipes, "Chique's hand"

## 1. Chique's hand, out of six directions

- **Date:** 2026-12-18
- **Considered:**
  - Menu board: a chalkboard ranked list, and the dish follows the cursor.
  - Lazy Susan: a rotating table you can drag.
  - Rantang: stacked tiffin tiers that slide out.
  - Podium: cloches lift, with confetti for #1.
  - Parade: kinetic marquee banners.
  - Chique's hand: fanned recipe-box cards.
- **Chosen:** Chique's hand, because "it actually works with cards and is more flexible with the
  pictures". It reuses the card `/recipes` already ships. With seven live recipes and few covers,
  it also copes with any mix of photo and no photo, where the dish-led directions needed a picture
  for every slot.
- **Trade-off:** it is the least novel of the six. The novelty is in the arrangement and the
  interaction, not in a new visual language.

## 2. No washi tape on the hand's cards

- **Date:** 2026-12-18
- **Considered:** keep `RecipeCard`'s tape · a paper clip · a push pin · photo corners · no fastener.
- **Chosen:** no fastener at all. The owner asked for the tape to go, and declined the other
  fasteners in the configurator. Cards held in a hand are not stuck to anything.
- **Trade-off:** the hand's card and the grid's card now differ by one feature. That is why the face
  is shared and the wrapper is not ([plan.md](plan.md), Approach).

## 3. Ranked #1 → #5 left to right, with #1 on top of the stack

- **Date:** 2026-12-18
- **Considered:**
  - Order: 1 → 5 left to right · #1 in the middle.
  - On top: #1 · #5 (how people really hold cards) · the middle card.
  - Title alignment: always left · toward the visible edge · centred.
- **Chosen:**
  - 1 → 5 left to right, with #1 on top. The owner asked for "lowest number top to bottom", which
    was read as stacking order. The Staircase arrangement, which steps down physically, was offered
    and not picked.
  - Titles stay left-aligned.
- **Trade-off:** each lower-ranked card hides under the one to its left, so the left ~40% of cards
  #2–#5 is covered at rest. That is where their titles start. The configurator flagged it and
  suggested "toward the visible edge" or "#5 on top". The owner kept this combination. Hover and
  focus reveal the whole card, and rank and difficulty sit on the visible right edge.

## 4. A fan

- **Date:** 2026-12-18
- **Considered:**
  - A fan, rotating about a common point.
  - An arc, which slides along a curve.
  - A straight row.
  - A staircase.
  - A dealer's ribbon spread.
  - Cards tossed on the table.
- **Chosen:** the fan, the arrangement option 6 was drawn as.
- **Trade-off:** it is the widest of the arrangements, at about 56rem. It only fits beside the copy
  at `xl`, which is why there are three layouts by breakpoint.

## 5. Rise and straighten on hover, neighbours lean away, no motion otherwise

- **Date:** 2026-12-18
- **Considered:**
  - On hover: rise · rise and straighten · pull forward and grow · flip to a back with the
    description · the whole hand opens · nothing.
  - Neighbours: lean away · fade · stay still.
  - Arrival: already there · dealt from off-screen · fan opens · drop in.
  - At rest: still · breathe · #1 peeks up.
- **Chosen:** rise and straighten, neighbours lean away, already there, still. These match what
  `RecipeCard` does in the grid (it straightens and lifts). The hand gets the same gesture with
  more travel.
- **Trade-off:** the hand gives no hint it is interactive until it is pointed at. It is lit by hover
  only, so touch devices get the swipe row instead (decision 8). The fan is gated on
  `(hover: hover)` as well as width, so this is true of touch tablets too.

## 6. The shipped recipe-box face, without description

- **Date:** 2026-12-18
- **Considered:**
  - Paper: recipe form · index card · kraft · graph paper.
  - Frame: double rule · single · stitched · none.
  - Photo: inset square · polaroid · full bleed · corner thumbnail · off.
  - Handwriting: five stacks.
  - Ink: blue · black · pencil · green.
  - Description: on · off.
  - Facts: time + serves · plus a count · none.
  - Difficulty: index tab · pill · spoons · hidden.
- **Chosen:** recipe form, double rule, inset square, ballpoint print (Kalam on the site), blue
  ballpoint, description off, time + serves, index tab. Apart from the description, that is the
  `/recipes` card exactly, and recipe-box-cards decisions 3–4, 6–7 and 11–15 apply unchanged (5 is the tape, dropped by decision 2).
- **Trade-off:** with no description, the face shows only the title and two facts. That is enough
  for a card the visitor sees for a second before clicking.

## 7. Rank as a playing-card corner, top-right only, nothing extra for #1

- **Date:** 2026-12-18
- **Considered:**
  - Rank: red-pen circle · playing-card corners · rubber stamp · ribbon bookmark · wax seal ·
    watermark · none.
  - For #1: a "Most cooked" banner · a gold star · a glow · nothing.
- **Chosen:** playing-card corners, with no extra for #1. The design treats the five as a hand of
  cards, so the corners are what makes it read as one. The number and pip sit top-right, and a
  rotated copy sits bottom-left. Both are `aria-hidden`; the `<ol>` carries the rank for screen
  readers.
- **Trade-off:** the bottom-left corner of cards #2–#5 sits on the covered side. It is a decorative
  duplicate, as on real cards, so losing it costs nothing.
- **Amended 2026-12-18, after seeing it built:** the rotated bottom-left copy is gone. The owner
  did not like the upside-down number, so each card keeps only the top-right corner (number over
  ♥). This also makes the trade-off above moot.

## 8. Phones get a swipe row, not a smaller fan

- **Date:** 2026-12-18
- **Considered:**
  - Shrink the fan to fit.
  - A swipe row.
  - A pile you tap to cycle.
- **Chosen:** a swipe row. It is a horizontal scroll-snap row of full, unoverlapped cards, #1 first,
  with the next card peeking in.
- **Trade-off:** the fan, and the stacking order of decision 3, exist only above `lg`. On a phone
  the ranks are carried by order and the corner numbers.

## 9. The page as backdrop, copy on the left, soft shadow

- **Date:** 2026-12-18
- **Considered:**
  - Backdrop: the page · card-table felt · rising out of a wooden recipe box · kitchen table.
  - Copy: left · centred above · right.
  - Shadow: soft · crisp · floating · none.
- **Chosen:** the page, copy on the left, soft shadow. This matches recipe-box-cards decision 10:
  no backdrop texture anywhere on the site. The shadow is `RecipeCard`'s own `box-shadow`.
- **Trade-off:** none new.

## 10. The fine-tune sliders become rules, not pixel values

- **Date:** 2026-12-18
- **Considered:** copying the configurator's numbers verbatim · turning each into a rule that
  survives a different card count, height or font.
- **Chosen:** rules. The owner asked to "generalize the fine tunings to be logical or defaults".

  | Configurator       | Picked | Becomes                                                                                                                                                       |
  | ------------------ | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | Cards              | 5      | Always 5, repeating recipes if fewer are published (decision 16)                                                                                              |
  | Fan angle          | 45°    | **11.25° between neighbours**, so 45° across five. It is a per-gap angle, so two cards don't splay 45° apart                                                  |
  | Curve              | 72%    | Fan radius **R = 3 card widths (45rem)** to the card centres. This matches the configurator's pivot within a few px, and scales with the card                 |
  | Overlap            | 35%    | **Dropped.** The slider had no effect on a fan; spacing follows from R and the angle (≈ 140px apart, ~42% overlap)                                            |
  | Card width         | 240px  | **15rem**, so it follows the root font size                                                                                                                   |
  | Hand-placed wobble | 1.5°   | A **fixed five-entry table** by slot, never random: rotation `−1.2°, +0.8°, −0.5°, +1.5°, −0.9°`, and a vertical offset of up to 2px. Straightening clears it |
  | Lift on hover      | 74px   | **4.5rem** (72px): enough to clear the neighbours' tops, on a rem grid                                                                                        |
  | Neighbour lean     | 2°     | **2°** away from the lifted card, plus a 9px slide (4.5px per degree, as in the configurator)                                                                 |
  | Corner radius      | 5px    | **4px**, `RecipeCard`'s radius, so the two are visibly one card family                                                                                        |

- **Trade-off:** the built hand will not be pixel-identical to the configurator screenshot. The
  radius in particular is a rounder number than the configurator's height-dependent pivot. Tune it
  by eye in the real build, and keep it as a multiple of card width.

## 11. "Popular" means the most views in the last 30 days, from our own counter

- **Date:** 2026-12-18
- **Considered:**
  - A hand-picked `featured_rank`.
  - Vercel Analytics, which is already loaded in `app/layout.tsx`.
  - Our own view counter in Supabase.
  - Newest first.
- **Chosen:** our own counter, ranking views over a rolling 30 days. The owner's call. Vercel
  Analytics was rejected for four reasons:
  - It counts by URL path. The slug follows the title, so a rename splits a recipe's count in two,
    and unpublished or deleted paths can still rank.
  - Hobby keeps only one month of data.
  - Reading it needs a Vercel token on the server, and those can't be scoped to read-only.
  - The public home page would depend on Vercel's API being up at render time.

  A hand-picked rank would be honest but static. Newest-first makes the ranks meaningless.

- **Trade-off:** a new table and a new anonymous write path (decision 13). The ranking also starts
  empty, and until views build up the hand shows the newest five.

## 12. Count with a client-side beacon, not a server `after()`

- **Date:** 2026-12-18
- **Considered:**
  - A server `after()` in the recipe page's `RecipeContent`.
  - A client effect that calls the rpc.
- **Chosen:** the client effect, in `RecipeViewBeacon`. `after()` would work today, because the page
  renders per request, but it has two problems:
  - It counts every crawler and link-preview bot.
  - It would stop counting without any error the day someone adds `generateStaticParams`, because
    `after()` then runs only at build.

  An effect fires only when a real browser opens the page, so `<Link>` prefetches never count either.
  It skips two cases:
  - **Outside the production deployment** (gated on `NEXT_PUBLIC_VERCEL_ENV`, not `NODE_ENV`: preview builds and a local `next start` are production builds too). There is one Supabase project, so a dev visit would count in
    production data, and StrictMode would count it twice.
  - **When the owner is signed in**, checked with `getSession()`, a local read.

- **Trade-off:**
  - `browser-client.ts` gains a second use beyond photo uploads, and CLAUDE.md has to say so.
  - Visitors with JavaScript off don't count.
  - A refresh counts again.

## 13. A `security definer` write function, callable by `anon`, past RLS

- **Date:** 2026-12-18
- **Considered:**
  - Granting `anon` insert/update on the table, under a policy.
  - A definer function as the only write path.
- **Chosen:** `record_recipe_view(p_recipe_id bigint)`, with `security definer` and
  `search_path = ''`.
  - It is the only write path: no role gets insert, update or delete on `recipe_views`.
  - It counts published recipes only.
  - Its upsert can only add 1 to a single row, so it is the narrowest possible write.

  This is the "deliberate discussion" CLAUDE.md requires before writes go past RLS. The owner has
  had it.

- **Trade-off:** anyone can call it in a loop and inflate a count. That is accepted for a personal
  site. The migration's comment records it and explains why its grant stance is the opposite of
  `save_recipe`'s.

## 14. Rank in SQL, re-rank hourly through the cache, and fill gaps with the newest

- **Date:** 2026-12-18
- **Considered:**
  - Selecting `recipe_views` and summing in JS.
  - A `recipe_view_totals(p_days)` aggregate function.
  - For the fill: random recipes · the first recipes of the normal list.
- **Chosen:**
  - **The aggregate function, `security invoker`.** `max_rows = 1000` would cut off a JS-side read
    without an error, already at 30 days × 34 recipes. PostgREST also refuses aggregates by default.
  - **`getPopularRecipes()` with `"use cache"`, `cacheTag("recipes")` and `cacheLife("hours")`.**
    It stable-sorts `getRecipes()` by the totals. Recipes with no views keep `getRecipes()` order,
    newest first, so the fill needs no code. The owner asked for whatever is easiest.
  - **Fallback on failure:** if the rpc fails it falls back to empty totals and does not throw.
- **Trade-off:**
  - New views reach the home page up to an hour late.
  - It reads the whole recipe list to pick five, which is fine at tens of recipes and should be
    revisited at hundreds.

## 15. Copy: no eyebrow, "most visited this month"

- **Date:** 2026-12-18
- **Considered:**
  - Keeping "Chique's favourites" and the configurator's "people cook most".
  - Dropping the eyebrow and saying "most visited this month".
- **Chosen:** no eyebrow, and the lede says "most visited this month". Under decision 11 the ranking
  comes from visits, not from cooking and not from Chique's own taste, so both old lines would have
  been untrue.
- **Trade-off:** the section loses its personal hook. The handwritten aside carries Chique's voice
  instead.

## 16. Fewer than five published recipes: repeat the list to fill five slots

- **Date:** 2026-12-18
- **Considered:**
  - Render however many exist.
  - Repeat recipes until there are five.
- **Chosen:** repeat. The owner's call ("just use the same one duplicate"). The list cycles: with two
  recipes, A, B fills as A, B, A, B, A, so the fan always holds five cards. At zero recipes, the
  section renders nothing.
- **Trade-off:**
  - The same recipe can appear under two ranks.
  - React keys must be the slot index, not the recipe id.
  - A screen reader hears the same link twice.

  All are accepted, because this only happens while the site has fewer than five published
  recipes.
