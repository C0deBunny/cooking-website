# Decisions: Mobile-friendly site

The options for decisions 2–7 are drawn as phone mockups in
[assets/mobile-fix-options.html](assets/mobile-fix-options.html).

## 1. Decide phone layout with CSS breakpoints, never JavaScript

- **Date:** 2026-12-20
- **Considered:** CSS breakpoints (`sm:`, `md:`) · a viewport hook such as `useIsMobile()` /
  `matchMedia` choosing what to render
- **Chosen:** CSS breakpoints. The server renders before any screen size exists, so a JavaScript
  branch renders the desktop layout first and switches after hydration, a visible jump on every
  phone load. `CLAUDE.md` already forbids touching `window` while rendering under the navbar's
  `Suspense`. Interactive pieces (the admin drawer, the ⋯ menus) are fine as client components; only
  the _choice of layout_ stays in CSS.
- **Trade-off:** both layouts ship in the HTML and one is hidden, so slightly more markup. It also
  rules out shadcn's built-in mobile sidebar, which switches on `useIsMobile()` (see decision 2).

## 2. Turn the admin rail into a menu button and drawer below `md`

- **Date:** 2026-12-20
- **Considered:** a tab strip above the page (the recommendation) · a fixed bottom tab bar · a ☰
  button opening a drawer · folding the three links into the navbar's "Admin" as a dropdown
- **Chosen:** the ☰ button and drawer, as the user's preference.
- **Trade-off:** the three destinations are hidden behind a tap. The navigation research favours
  visible tabs for 3–5 items, because hamburger menus are less discoverable. The ready-made version
  is ruled out by decision 1, so the trigger is a hand-rolled, CSS-toggled button around a `Sheet`,
  more work than the tab strip. In return the admin pages carry no navigation chrome on a phone
  while the drawer is closed. The bottom bar lost on fixed-layer cost (padding, safe areas, clashes
  with toasts and the wizard's Back/Next). The navbar dropdown lost because it would put admin
  structure into shared public chrome.

## 3. Collapse the recipe table to priority columns and a ⋯ menu below `sm`

- **Date:** 2026-12-20
- **Considered:** priority columns + a ⋯ actions menu · stacked cards with one-tap action buttons ·
  a sticky title column over a sideways scroll
- **Chosen:** priority columns + ⋯. It is still one table with one markup, so sorting, the empty
  state and the expand-for-details row keep working. It is the "hide secondary columns, expand for
  the rest" pattern the table research recommends for admin lists.
- **Trade-off:** every action takes two taps on a phone, and the actions exist twice (icons from
  `sm`, a menu below it), which can drift. Stacked cards lost on keeping a second layout in sync
  and on height. The sticky column lost because it leaves the actions off-screen, the problem
  being fixed.

## 4. Split each ingredient row onto two lines below `sm`

- **Date:** 2026-12-20
- **Considered:** two lines (amount · unit · controls, then the name full-width) · one line with
  ↑ ↓ ✕ folded into a ⋯ menu · read-only summary rows that open for editing on tap
- **Chosen:** two lines. The name, the field that matters most, gets the full width. It is a
  `grid-template-areas` change in `IngredientsPanel` only, with no new state, and reordering stays
  one tap.
- **Trade-off:** the list is about twice as tall on a phone, and the column header row has to hide
  because nothing lines up under it, so the placeholders carry the meaning. The ⋯ menu still left
  the name about 120px and would have changed the shared `RowControls`. Summary rows needed
  per-row open state and focus handling, real client logic for a layout problem.

## 5. Put the step controls on the step number's line below `sm`, and leave `RowControls` alone

- **Date:** 2026-12-20
- **Considered:** controls on a header line with the number · controls on the bottom line beside
  "Add photo" · a ⋯ menu under the number
- **Chosen:** the header line. The line beside the number is already empty, the controls stay one
  tap, and placing them by the number makes clear which step "up" moves. `ImageField` widens with
  the text column, as its placement intends.
- **Trade-off:** one extra short line per step. The bottom-line option lost because a step with a
  photo puts the thumbnail's own replace/remove buttons on that line, two sets of ✕ side by side.
  With decision 4, this keeps `RowControls` shared and unchanged.

## 6. Shrink the wizard stepper to one row of icons, and keep every ✓ in it

- **Date:** 2026-12-20
- **Considered:** one row of tappable icon circles plus the current step's label · "Step 2 of 4"
  with a progress bar · a collapsible "Step 2 of 4 ▾" that expands to today's list
- **Chosen:** the icon row. It is the only option that keeps each step's own ✓ visible in the
  stepper (the documented rule that the stepper is the only place completeness is shown) and keeps
  one-tap jumping, which edit mode's stepper-as-tabs depends on. About 90px with the banner, down
  from about 340px.
- **Trade-off:** the other steps' names show only as icons, so each circle needs an `aria-label`
  with its title and status. The progress bar is the most familiar phone pattern but drops both the
  ✓s and the jumping. Adopting it would have meant reopening the completeness rule and recipe-edit
  decision 7. The collapsible version hides the ✓s by default behind a "3/3 ✓" summary, a second
  completeness signal of the kind the rule forbids.

## 7. Scope the recipe page's sticky pill to the Ingredients and Method cards

- **Date:** 2026-12-20
- **Considered:** wrapping Ingredients + Method and moving the pill to the end of that wrapper ·
  hiding the pill below `sm` · fading it in with a scroll-driven animation · an icon-only pill in
  the corner on phones
- **Chosen:** the wrapper. A sticky element cannot leave its containing block, so the pill only
  floats once the Ingredients card is on screen. That clears the first screen (title, photo, stat
  bar) at every width, with no JavaScript, no browser-version caveat, and the pill still plain
  anchors. It keeps [recipe-detail decision 9](../recipe-detail-overhaul/decisions.md)'s floating pill
  on phones, the form that decision chose because it "still works when the phone layout is done".
- **Trade-off:** this changes desktop too, where the pill also stops showing over the hero. That is
  wanted, but it is a desktop change in a mobile plan. It **supersedes recipe-detail decision 14's
  note** listing "the pill hidden" among the phone-layout prefixes. Hiding it would remove
  jump-to-Method exactly where it helps most, mid-recipe on a phone. The scroll-driven fade needs
  Safari 26+ / Firefox 159+, so older iPhones would keep today's bug, and an invisible pill still
  takes taps. The icon-only pill still covered part of the 2×2 stat bar.

## 8. Put the ☰ trigger in one row in the admin layout, not beside each page title

- **Date:** 2026-12-20
- **Considered:** a ☰ button next to each page's title (as mocked) · one compact row at the top of
  the admin content area, below `md` only, showing ☰ and the current section's name
- **Chosen:** the layout row. A per-title button needs three places (`AdminPageHeader` and the two
  `<h1>`s inside `RecipeWizard`) and still misses `/admin/preview/[slug]`, which has no page
  header. One row in `app/admin/layout.tsx` covers every admin page, present and future, and
  naming the current section doubles as a "you are here".
- **Trade-off:** one extra line at the top of every admin page on a phone, roughly what the tab
  strip in decision 2 would have cost. It's decided at implementation, settling the plan's first
  open question.

## 9. Fix iOS zoom-on-focus with one touch-only CSS rule, not per input

- **Date:** 2026-12-20
- **Considered:** overriding `md:text-sm` at every `Input`/`Textarea` call site · regenerating
  `components/ui/input.tsx` and `textarea.tsx` with `text-base` at all widths · one rule in
  `app/globals.css` under `@media (pointer: coarse)` setting form fields to 16px
- **Chosen:** the touch-only rule. iOS zooms on focus only on touch devices, so that is where the
  16px has to be. Desktop mouse users keep the 14px design, the generated shadcn files stay
  untouched, and one rule also covers custom inputs like `TagPicker`'s, plus any added later.
- **Trade-off:** it's a global, unlayered rule that beats Tailwind utilities, so a field
  deliberately styled smaller on touch devices would be overridden, but none exists. It can't be
  seen in desktop Chromium without touch emulation.

## 10. Use the compact icon-row stepper only below `sm`; keep the tablet layout

- **Date:** 2026-12-20
- **Considered:** the icon row up to `lg` · the icon row below `sm` only, keeping today's 2×2 at `sm`
  and one row at `lg`
- **Chosen:** below `sm` only. The audit found the stepper too tall only on phones. At `sm`–`lg`
  the 2×2 has the room it needs, and leaving it alone keeps the change small.
- **Trade-off:** the stepper has three layouts instead of two.

## 11. Import `cn` from `@/lib/utils` in the generated dropdown menu, not from the `cn` package

- **Date:** 2026-12-20
- **Considered:** keeping `components/ui/dropdown-menu.tsx` exactly as `npx shadcn add` wrote it,
  which imports `cn` from shadcn's new `cn` npm package and adds it as a runtime dependency ·
  changing that one import to `@/lib/utils` and not adding the package · migrating the whole
  project to the `cn` package
- **Chosen:** `@/lib/utils`. The registry item now targets shadcn's `cn` package (a compiled
  replacement for `clsx` + `tailwind-merge`), but every other `components/ui` file, and
  `CLAUDE.md`'s rule about the `utils` alias, uses `lib/utils.ts`. Keeping the package would put two
  class-merging implementations in the app for one file.
- **Trade-off:** a one-line hand edit to a generated file. Re-running `shadcn add dropdown-menu`
  will bring the `cn` import back, so redo the edit. Moving the project onto `cn` is open as its own
  change: shadcn ships a migration for it.
- **Superseded 2026-12-23:** the project moved onto the `cn` package after all, once it turned out
  that every registry component, not just this one, imports from `"cn"`. `lib/utils.ts` re-exports
  it, so both import paths resolve to the same function and the hand edit no longer matters. See
  known issue 10 in `docs/known-issues.md`.
