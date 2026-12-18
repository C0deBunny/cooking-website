# Plan: Home — popular recipes, "Chique's hand"

## Goal

Fill the `{/* TODO Featured Recipes */}` slot in `app/page.tsx` with a section that shows five
recipes as a **hand of recipe cards**: the same handwritten recipe-box card `/recipes` already uses,
fanned out like playing cards, ranked #1 to #5 from left to right, with #1 on top of the stack.
Pointing at a card lifts it out of the hand and straightens it; the cards beside it lean away.

The owner picked this out of six directions ("it actually works with cards and is more flexible with
the pictures"), then tuned it in an interactive configurator. Every pick is recorded in
[decisions.md](decisions.md); the fine-tune sliders were turned into general rules rather than
copied as pixel values (decision 10).

**"Popular" means the most-viewed recipes of the last 30 days**, counted by the site's own counter in
Supabase (decision 11). That counter is the back-end half of this plan:

- a `recipe_views` table;
- one anonymous write function;
- one aggregate read function;
- a client-side beacon on the recipe page;
- a cached, hourly re-ranked read that feeds the hand.

Until views build up, the empty slots fill with the newest recipes.

## Non-goals

- **No new card design.** The face is the shipped recipe-box card — paper, double rule, inset photo,
  Kalam in blue ink, index tab. What changes is how the cards are held, not what they look like.
- **No washi tape.** The hand drops it (decision 2). `/recipes` keeps its tape; this plan does not
  touch the grid's look.
- **No entrance animation and no idle motion.** The cards are already dealt when the page loads,
  and they hold still (decision 5).
- **No "New Recipes" or "About me" section.** Those are the other two TODO slots in
  `app/page.tsx` and stay TODOs.
- **No Vercel Analytics as the source.** It is already loaded in `app/layout.tsx` and stays there
  for traffic stats, but the ranking does not read it (decision 11).
- **No visitor deduplication, bot filtering or anti-abuse.** A refresh counts again. Anyone can call
  the write function in a loop and inflate a count. Both are accepted for a personal site
  (decision 13).
- **No admin view of the counts** and no all-time ranking UI. The table supports both later, but
  neither is built now.
- **No cookies, no storage, no IP address.** The counting is anonymous, so no consent banner is
  needed.

## Context

Read `CLAUDE.md` first. Here is what is specific to this change.

- **`components/shared/RecipeCard.tsx` is the card, and its header comment is required reading.**
  Several of its rules carry straight over to the hand, and each one looks like decoration:
  - The card has one stretched link.
  - Its shadow is a `box-shadow`, never a `drop-shadow`.
  - Its hover animates the registered `--card-lift` property, never `rotate`, `translate` or `scale`
    directly. Tilted text blurs otherwise.
  - `hover:` only fires on devices that can hover.

  The full trail is `docs/plans/recipe-box-cards/`, and the face's look is fixed by its decisions 3–4,
  6–7 and 11–15.

- **Paper tokens already exist** in `app/globals.css`, in light and dark versions: `--paper`,
  `--paper-ink`, `--paper-muted`, `--paper-accent` and `--paper-rules`. Kalam is `font-hand`,
  loaded through `next/font` in `app/layout.tsx`. The configurator used Segoe Print as a stand-in
  for "Ballpoint print". On the site that means Kalam.
- **`getRecipes()` in `lib/recipes/queries.ts`** is the cached, `"recipes"`-tagged list read. It
  returns `RecipeListItem` with the primary cover path embedded. Any new read for this section
  must also be `"use cache"` + `cacheTag("recipes")`. Without the tag, a save never refreshes the
  home page.
- **No `Math.random()` for the hand-placed wobble.** Next aborts a prerender that reaches it (see
  CLAUDE.md, Caching & rendering), and a random tilt would also differ between server and client.
  The wobble is a fixed table indexed by position (decision 10).
- **There is one Supabase project.** `npm run dev` writes to production data, which is why the
  beacon counts nothing outside a production build (decision 12).
- **`supabase/config.toml` sets `max_rows = 1000`**, and PostgREST cuts responses past that off
  without an error. This is why the totals are summed in SQL and never in JS (decision 14).
- **`recipes.id` is a `bigint` identity column**, not a uuid. The new table's key and both functions
  take `bigint`.
- **`save_recipe()` stays the only write path for recipe content.** `record_recipe_view()` is a
  deliberate second write path for something that is not content. It is `security definer`,
  callable by `anon`, which is the opposite of `save_recipe`'s stance in
  `20260801145324_save_recipe_function.sql`. Read that file's grant block and its comment before
  writing this one.
- **`lib/supabase/browser-client.ts` is approved for photo uploads only.** The beacon becomes its
  second approved use, and CLAUDE.md's clients table has to say so.
- **The home page has no page shell.** It is a stack of full-width sections, as `HeroSection` shows.
  The section uses the `max-w-7xl mx-auto px-6` body width, without the tinted header band.

## Approach

**One server component, all CSS, no `"use client"`.** Like `RecipeCard`, nothing here needs state.
Hover, focus, neighbour lean and the phone layout can all be expressed in CSS:

- **The hovered card** is `li:hover`, or `li:has(a:focus-visible)` for keyboard users.
- **The cards to its right** are the later siblings, `li:hover ~ li`.
- **The cards to its left** are `li:has(~ li:hover)`.

A client component would ship all five cards to the browser for an effect CSS already does.

**Share the card face, not the card.** `RecipeCard` is two things:

- **The face:** the paper with its frame, the photo, the ruled title, the facts row and the index tab.
- **The grid wrapper:** the tape, the `nth-child` tilt and the grid hover.

Extract the face into a shared component, used by `RecipeCard` and by the hand. The hand
needs these props:

| Prop          | `RecipeCard`            | The hand                                            |
| ------------- | ----------------------- | --------------------------------------------------- |
| Heading level | `h2`                    | `h3`, because the section's own heading is the `h2` |
| `sizes`       | the grid's own value    | `15rem`                                             |
| Description   | shown                   | hidden                                              |
| Top padding   | 24px, room for the tape | standard; no tape to clear                          |

A `variant` prop on `RecipeCard` was the alternative. It would fork every class string on the
wrapper, which is exactly the part that differs. Two copies of the face were also rejected: they
would drift.

**The fan geometry, as CSS.** Each card gets two custom properties, set inline from its index:

- `--a`: its angle in the fan;
- `--z`: its stacking order.

Its resting position comes from CSS trig on those:

- `translate`: `R·sin(a)` across, `R·(1 − cos a)` down;
- `rotate`: `a` plus the slot's wobble.

`R` is the fan's radius, measured to the card centres (decision 10). The values are deterministic
functions of the index, so the server can render them. Stack all cards in one grid cell
(`grid-area: 1 / 1`). This gives them equal height for free, and a card without a photo fills the
extra height with ruled lines, the same behaviour as recipe-box decision 15. The wrapper reserves
the fan's footprint with padding, because the transforms take no layout space.

**Hover, as two registered numbers.** Give the hand its own registered properties: one for the
lift (0 → 1) and one for the lean (−1 / 0 / +1). It needs its own because `--card-lift` is
`inherits: false`, and it is read on the grid card's own element. Rotate, translate and z-index are
all derived from those two numbers, which is the same technique and the same reason as
`RecipeCard`'s hover.

**Layout by breakpoint, never by scaling.** The fan is about 56rem wide.

| Viewport                                        | Layout                                      |
| ----------------------------------------------- | ------------------------------------------- |
| `xl` (1280px) and up, **and `(hover: hover)`**  | Copy on the left, fan on the right          |
| `lg` to `xl`, **and `(hover: hover)`**          | Copy stacked above the fan                  |
| Below `lg`, **or any device that cannot hover** | The swipe row: a horizontal scroll-snap row |

In the scroll-snap row the cards sit flat, side by side, at full face, alternating a ±1° tilt. #1
comes first, and the next card peeks in so the row reads as scrollable (decision 8).

Don't `scale()` the fan to make it fit. A transformed ancestor is the same blur trap as the card's
own transforms.

**Popularity: count in the browser, rank in SQL, read through the cache.**

1. **Count.** `RecipeViewBeacon` is a client component rendered inside the recipe page's existing
   `Suspense` boundary. On mount it calls `record_recipe_view(id)` through the browser client:
   fire and forget, with errors swallowed. It is an effect and not a server `after()`, because
   crawlers, link previews and `<Link>` prefetches never run it (decision 12). The function writes
   one row per recipe per day and bumps its counter. It counts only published recipes, so drafts
   and made-up ids count nothing.
2. **Rank.** `recipe_view_totals(p_days)` sums the last `p_days` days per recipe in SQL. It is
   `security invoker`, so `anon` sees totals for published recipes only, through the table's
   select policy.
3. **Read.** `getPopularRecipes()` is `"use cache"`, `cacheTag("recipes")` and `cacheLife("hours")`.
   It takes `getRecipes()`, which is published only, newest first and carries the covers. It
   stable-sorts that list by the 30-day totals and keeps the first five. A stable sort leaves
   recipes with no views in `getRecipes()` order, so the "fill with the newest" fallback needs no
   code of its own (decision 14). The page re-ranks at most once an hour, whatever the traffic. A
   rename, unpublish or delete still refreshes it immediately through the tag.

## Components

- **`components/shared/RecipeCardFace.tsx`** (new) holds the paper face and index tab, lifted out
  of `RecipeCard` unchanged, plus the props listed in the table above. Its header comment carries the
  load-bearing notes that concern the face. The wrapper notes stay in `RecipeCard`.
- **`components/shared/RecipeCard.tsx`** becomes the grid wrapper around the face: the tape, the
  tilt, the grid hover and the grid `sizes`. Nothing on `/recipes` may change visibly. Compare it
  before and after.
- **`app/_components/ChiquesHand.tsx`** (new; PascalCase per CLAUDE.md) is the section.
  - **Copy:** the eyebrow, the `h2`, the lede, a handwritten aside with its arrow, and a "browse"
    link to `/recipes`.
  - **The hand:** an `<ol>` of up to five `<li>`s, each holding a face, laid out as above.
  - **Rank:** the playing-card corners, as an `aria-hidden` element on each card.
  - **Props:** an ordered `RecipeListItem[]`. The section takes no query of its own.

  It is route-specific, so it sits under the route, not in `components/`.

- **`app/page.tsx`** replaces the Featured Recipes TODO with
  `<ChiquesHand recipes={await getPopularRecipes()} />`.
- **`app/globals.css`** gets the two registered properties for the hand. Add the neighbour-lean
  sibling selectors here only if they are unreadable as Tailwind arbitrary variants. If the corner
  pip needs a red with no paper token, add one in light and dark versions, as recipe-box decision 4
  did.
- **`supabase/migrations/<ts>_recipe_views.sql`** (new; create it with
  `npx supabase migration new recipe_views`) holds four things.
  - **The table** `public.recipe_views`:
    - `recipe_id bigint not null references public.recipes(id) on delete cascade`;
    - `day date not null default current_date`;
    - `views integer not null default 1`;
    - `primary key (recipe_id, day)`.

    One row per recipe per day, so the same rows answer both "last 30 days" and "all time".

  - **Permissions.**
    - RLS is enabled, and select is granted to `anon` and `authenticated`.
    - The `anon` select policy is an `exists()` on the published parent, copied from
      "anon reads steps of published recipes" in the initial schema.
    - The `authenticated` select policy is `using (true)`.
    - Nobody is granted insert, update or delete. Writes go only through the function below.
  - **`record_recipe_view(p_recipe_id bigint) returns void`**, `language sql`,
    `security definer`, `set search_path = ''`. The body is:

    ```sql
    insert into public.recipe_views (recipe_id, day, views)
    select r.id, current_date, 1 from public.recipes r
    where r.id = p_recipe_id and r.published
    on conflict (recipe_id, day) do update set views = public.recipe_views.views + 1;
    ```

    Revoke execute from `public`, then grant it to `anon, authenticated`. The comment says why this
    is definer and anon-callable (decision 13).

  - **`recipe_view_totals(p_days int default 30) returns table(recipe_id bigint, views bigint)`**,
    `security invoker`, `set search_path = ''`. It runs `sum(views) … where day > current_date -
p_days group by recipe_id`, with explicit grants to `anon, authenticated`.

  Then run `npm run db:push` and `npm run db:types`. The push lands **before** the code deploys
  (see Risks).

- **`app/recipes/[slug]/_components/RecipeViewBeacon.tsx`** (new) is `"use client"` and renders
  `null`. Its `useEffect` does three things:
  1. Returns early if `process.env.NODE_ENV !== "production"`.
  2. Returns early if `(await supabase.auth.getSession()).data.session` exists, so the owner's own
     visits don't count. It is a local read with no network call, which is fine because this is
     not a security decision.
  3. Otherwise calls `.rpc("record_recipe_view", { p_recipe_id })` and swallows any error.
- **`app/recipes/[slug]/page.tsx`** renders `<RecipeViewBeacon recipeId={recipe.id} />` inside
  `RecipeContent`, which is already inside the `Suspense` boundary. Don't move it outside.
- **`lib/recipes/queries.ts`** gets `getPopularRecipes()`, as described in Approach. It calls
  `recipe_view_totals` on the public client with `p_days: 30` and builds a `Map` from id to views.
  **If the rpc fails, it logs with `console.error` and ranks against empty totals, which shows the
  newest five. It does not throw.** A broken counter must not take the home page down, unlike
  `getRecipes()`, which does throw. Reading the whole list to sort it is fine at tens of recipes;
  revisit at hundreds.
- **`types/database.ts`** is regenerated by `npm run db:types`, never edited by hand.
- **`CLAUDE.md`**, once this lands:
  - "Four tables" becomes five.
  - `recipe_views` is noted as the exception to "`save_recipe` is the only write path": it is not
    recipe content, and `record_recipe_view` is its only write path.
  - The `browser-client.ts` row in the clients table adds the view beacon.

## Build specification — corrections from the plan review (2026-12-18)

An independent review checked this plan against the code and Next's shipped docs. Its findings are
folded in here. **Where this section and the text above disagree, this section wins.**

### Front end

1. **Fan only where hover exists.** The fan renders under
   `@media (hover: hover) and (min-width: 64rem)`. Define it as a custom variant in `globals.css`.
   Everything else gets the swipe row, including an iPad in landscape, which would otherwise get a
   fan it cannot lift. The neighbour-lean sibling selectors (`li:hover ~ li`,
   `li:has(~ li:hover)`) are **not** wrapped by Tailwind the way `hover:` is, so gate them inside
   the same media query by hand.
2. **Which element carries what:**
   - **The `<li>`** carries the resting pose: `translate` (`R·sin a`, `R·(1 − cos a)` + wobble
     y), `rotate: a + wobble`, and its stacking `z-index`. It is also the hover target, and it never
     moves on hover. That is what prevents the flicker.
   - **The inner element**, the face's wrapper, carries only the hover change:
     - straighten: `rotate: calc(-1 * (a + wobble) * lift)`;
     - lift and lean.

     Its `translate` runs in the li's rotated frame. Rotate the lift vector back by the same
     angle, or apply the straighten rotation before the lift, so an outer card rises straight up and
     not along a 22.5° slant.
3. **Fan angle per card:** `a = (i − (n − 1) / 2) × 11.25°`, with `n = 5` always (decision 16).
4. **Registered properties.** The hand's lift (0 → 1) and lean (−1 / 0 / +1) are registered with
   **`inherits: true`**. They are set on the li, with the `transition` on the li too. They are read
   by the inner element, so if they are copied from `--card-lift`'s `inherits: false` the hover dies
   silently. The real reason for two new properties is the lean axis, not inheritance.
5. **z-index is set on the state, not derived from the lift.** The hovered or focused li gets a fixed
   top z (as `RecipeCard`'s `hover:z-10` does). An interpolated z flips mid-animation.
6. **No click dead zone under a lifted card.** In the hand, extend the stretched link's `::after`
   downward by the lift, e.g. `bottom: calc(-4.5rem * var(--lift))`. Without this, the strip the
   card lifted out of stays hovered but clicks nothing.
7. **What each wrapper provides.** On the grid, `RecipeCard`'s `<article>` carries things the face
   relies on:
   - `relative isolate`: the index tab is `absolute -z-10`;
   - `flex flex-col`: the paper is `flex-1`;
   - `rounded-[4px]` and the `box-shadow`.

   Both wrappers must provide all of these, or the face gets its own root carrying them. Decide
   once, then compare `/recipes` before and after, in light and dark.

8. **Face props**, completing the table in Approach:
   - top padding: `pt-4` in the hand, `pt-6` on the grid;
   - `eager`: false in the hand, because the section is below the hero;
   - heading level, `sizes` and description as in the table.
9. **Reduced motion:** `motion-reduce:transition-none`, as `RecipeCard` has.
10. **Keys are the slot index** (decision 16: the list can repeat a recipe).

### Back end

11. **`recipe_view_totals` is `language sql stable`**, with the table aliased (`from
public.recipe_views rv … rv.recipe_id`). In plpgsql, the `returns table` columns would clash
    with the table's columns ("column reference is ambiguous"), and the no-throw fallback would hide
    it forever.
12. **Belt-and-braces grants.** Start with `revoke all on public.recipe_views from anon,
authenticated;` before the `grant select`. Revoke execute from `public` on both functions before
    granting it, as the existing migrations do.
13. **The beacon counts only on the production deployment.** Gate it on
    `process.env.NEXT_PUBLIC_VERCEL_ENV === "production"`, not `NODE_ENV`. Preview deployments and a
    local `next start` both run with `NODE_ENV=production`, and on a preview domain the owner is not
    signed in.
14. **The beacon counts once per mount of a recipe, not once per show.** Under `cacheComponents`,
    a page you navigate away from is kept in a hidden `<Activity>`, and its effects re-run when it
    becomes visible again. Back to a recipe would count twice. Guard with a `useRef` holding the
    last counted `recipeId` (Next's `preserving-ui-state` guide, "Tracking whether an Effect has
    run before"), with `[recipeId]` as the effect's dependencies.
15. **Keep supabase-js out of the recipe page's first load.** Load the browser client with
    `await import("@/lib/supabase/browser-client")` inside the effect. `getSession()` is local
    unless the token has expired, in which case it refreshes over the network. That is harmless
    here.
16. **A failed rpc is cached for minutes, not an hour.** Call `cacheLife("hours")` on success and
    `cacheLife("minutes")` in the catch. When both run, Next uses the shortest. Without this, a
    failure during the build is baked in for an hour.
17. **`max_rows`:** `supabase/config.toml` pins only the local stack. The hosted limit is a
    dashboard setting. The conclusion (sum in SQL) is unchanged.
18. **Docs that would contradict the new write path**, to update alongside CLAUDE.md:
    - `docs/permission-model.md`: the visitor row says "no" to writes for "all four tables", and
      "an anonymous write is refused twice over".
    - `docs/database-workflow.md`: "`save_recipe` is the only write path". Give
      `record_recipe_view` its own short section beside it.

### Verification

- `npm run lint`, `npm run typecheck` and `npm run format:check` are clean.
- `npm run build` lists `/` as revalidating hourly.
- After `db:push`, `npx supabase db query --remote --read-only "select * from public.recipe_view_totals(30)"`
  runs without error.
- `/recipes` looks the same before and after the extraction, in light and dark.
- The hand is checked in a headed browser:
  - hover each card;
  - Tab through all five;
  - click the lifted strip;
  - dark and light;
  - widths 1440, 1100 and 390.
- After deploy, opening a recipe on production increments today's row, and a second open from Back
  does not.

## Risks

- **#1 on top covers the start of every other title.** The cards run left to right with the
  lower-ranked ones underneath, so about 40% of the left side of cards #2–#5 is hidden at rest. That
  is where a left-aligned title starts. A short title like "Pom" can vanish entirely until the card
  is pointed at. The configurator flagged this and the owner kept the order and "Always left"
  (decision 3). The mitigations are already in the design:
  - hover or focus lifts the card out whole;
  - the rank corner and the difficulty tab sit on the visible right edge;
  - the link's accessible name is the full title either way.
- **The lifted card flickers.** If the element that receives `:hover` is the one that moves, a card
  lifted 4.5rem leaves the pointer over the card behind it. That card then takes the hover, and the
  two alternate. The configurator hit this. Keep the hover target at the resting position: hover
  the static `<li>` and transform the face inside it.
- **Hover and focus cannot share one transition source.** A keyboard user can tab to card #3 while
  the mouse rests on card #1, so two cards are "active" at once. Give focus the same lift and let
  the later rule win. Check that it doesn't strobe.
- **Extracting the face can change `/recipes`.** The face moves into a new component. A missed class
  or a changed padding shows up only on the grid. Verify `/recipes` against a screenshot taken
  before the change, in light and dark.
- **The footprint is tight at `xl`.** The copy column gets about 300px beside a 56rem fan inside
  1232px of content. If it is too tight, move the breakpoint up. Don't shrink the cards: they are
  15rem so the photo reads.

- **Deploy order.** The home page is prerendered at build. If the code ships before
  `npm run db:push`, the rpc fails. Thanks to the fallback, the hand then shows the newest five.
  Without the fallback, the build fails. Push first anyway.
- **Never `updateTag` when a view is recorded.** Every visit would throw away the page cache. The
  view write sits outside the cache system entirely, and `cacheLife("hours")` is how new counts
  reach the page.
- **Never sum `recipe_views` in JS.** `max_rows = 1000` would cut off the rows without an error once
  30 days × recipes passes 1000, which it already does at 34 recipes. The ranking would then go
  wrong with nothing to show for it. PostgREST also refuses aggregates by default.
- **It starts empty.** Until views build up, the hand is the newest five. That is expected, not a
  bug.
- **Counts are only roughly honest.** Refreshes count, and a script can inflate a count. Both are
  accepted (decision 13).
- **Days are UTC** (`current_date` in Supabase). That doesn't matter for a 30-day window.
- **`npm run seed` wipes the counts.** It deletes every recipe, and the cascade takes their views
  with them. That is fine while seeding is still allowed.

## Open questions

1. **~~What makes a recipe "popular"?~~ Resolved:** views over the last 30 days, from the site's
   own counter (decisions 11–14).
2. **~~Section copy.~~ Resolved (decision 15).** No eyebrow. The heading is "Pick a card, any
   card", and the lede says "most visited this month". Keep the aside ("these go first when the
   family visits!") and the button ("Open the recipe box →") from the configurator.
3. **~~Fewer than five recipes.~~ Resolved (decision 16).** The hand always holds five cards. If
   fewer than five recipes have views, the newest fill the rest (decision 14). If fewer than five
   are _published_, the list repeats itself until there are five. At zero, the section renders
   nothing.

## Assets

- [popular-recipes-options.html](assets/popular-recipes-options.html): the six directions this was
  picked from (menu board, lazy Susan, rantang, podium, parade, Chique's hand), with research
  sources.
- [chiques-hand-configurator.html](assets/chiques-hand-configurator.html): the configurator the
  picks came from. Load the "Option 6, as asked" preset and set the picks in [decisions.md](decisions.md) to see
  the chosen hand. Its "costs" panel shows the decision 3 trade-off.
