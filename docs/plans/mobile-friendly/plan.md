# Plan: Mobile-friendly site

## Goal

Make the whole site usable on a phone (360–390px wide) and on a tablet (768px). Concretely, on every route:

- nothing scrolls sideways;
- every tap target is at least 24×24px, the WCAG 2.2 AA minimum, and 44×44px where it is cheap;
- every text field renders at 16px or more, so iOS Safari does not zoom in on focus;
- the first screen of a recipe shows its title, photo and stats with nothing floating over them.

The public pages are already close. The admin is unusable on a phone today, almost entirely because of one cause, the rail.

## Non-goals

- **Cook Mode** (a Screen Wake Lock toggle on the recipe page). It came up in the strategy research as the best-documented mobile win for recipe sites, but it was not chosen for this change. It is a feature, not a fix, and gets its own plan if wanted.
- **Tickable ingredients.** Still deferred by [recipe-detail decision 7](../recipe-detail-overhaul/decisions.md); nothing here makes it easier or harder.
- **Changing desktop.** Every change below applies only under a breakpoint, except the recipe page's floating pill (decision 7), which now appears later at every width.
- **A dark-mode or landscape redesign.** Both get a check during verification, not a design pass.
- **A test suite.** Verification is the audit below plus a real device, per `CLAUDE.md`.

## Context

### What the audit found (2026-12-20)

The audit measured every route at 360, 390 and 768px in a Chromium window, signed in for `/admin`. The checks were sideways overflow (`scrollWidth` against the viewport), interactive elements under 24px, text fields under 16px, and full-page screenshots.

| #      | Where                                     | Measured                                                                                                                                                                               |
| ------ | ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A1     | Every `/admin` page                       | The rail stays 224px wide and leaves the page **49px** at 360 and 79px at 390, so each page scrolls sideways by 20–101px. With the rail hidden, overflow was zero on every admin page. |
| A3     | `/admin/manage`                           | The table is **644px wide inside a 325px card**. Status, Updated and all four row actions sit off-screen.                                                                              |
| A2     | Wizard · Ingredients                      | The ingredient _name_ input is **22px wide**. The grid `5rem 5.5rem 1fr auto` plus ↑ ↓ ✕ does not fit.                                                                                 |
| A4     | Wizard · Steps                            | The instruction column gets about 160px beside the number and ↑ ↓ ✕.                                                                                                                   |
| A6     | Wizard, every step                        | Below `sm` the stepper stacks vertically. With the banner that is about **340px** before the panel starts.                                                                             |
| A5     | Wizard · Details                          | The tag input is 14px and 20px tall, so iOS zooms in on focus.                                                                                                                         |
| A7     | `/admin/manage`                           | The sort buttons are 20px tall.                                                                                                                                                        |
| P1     | `/recipes/[slug]`                         | The floating Ingredients · Method · ↑ pill covers the stat bar on the first screen at 390×844.                                                                                         |
| P2     | `/recipes/[slug]`                         | The stat bar stays four columns at 360px: "2 h 30" breaks onto two lines and the labels are **9px**.                                                                                   |
| P3     | Footer, every page                        | The social icons are 18×24px tap targets.                                                                                                                                              |
| P4     | `/recipes`, admin forms at `md+`          | shadcn's `Input`/`Textarea` are `text-base md:text-sm`, so from 768px (iPad) fields drop to 14px and zoom on focus.                                                                    |
| (fine) | Home, `/recipes`, Filters sheet, `/login` | No overflow anywhere. The Filters sheet already has large chips, and its slider thumb has a 40px hit area (`after:-inset-3`).                                                          |

**Limits of that audit:** it was desktop Chromium resized to phone widths, not a phone. There is no touch, no iOS toolbar, no safe areas, and the desktop scrollbar ate 15px, so the numbers are slightly harsher than a real phone. It did not cover dark mode, landscape, or `CropDialog`.

### Rules this change has to respect

`CLAUDE.md` already states most of these. They're gathered here because each one rules out an otherwise tempting fix:

- **Layout is decided in CSS, not JavaScript** (decision 1). The server cannot know the viewport. `CLAUDE.md`'s Caching section also forbids touching `window` while rendering under the navbar's `Suspense`.
- **`collapsible="none"` on `AdminSidebar` is deliberate.** shadcn's off-canvas mode is `fixed h-svh` and slid under the navbar and over the footer. Its built-in mobile drawer switches on `useIsMobile()` (`hooks/use-mobile.ts`), which is exactly what decision 1 forbids.
- **The stepper is the only place completeness is shown.** Each ✓ is that step's own `safeParse`. In edit mode the stepper is also the tab bar (recipe-edit decision 7) and carries the "changed" dot (decision 9).
- **`RowControls` is shared** by the ingredient and step lists.
- **`RecipeArticle` adds no client code.** The pill is plain anchors that work with JavaScript off. Its `placeholders` flag already suppresses the pill in the Review preview. [Recipe-detail decision 9](../recipe-detail-overhaul/decisions.md) chose the floating pill and explains its `mt-6`/`pb-10` rest position. Decision 14 already chose the 2×2 stat bar for phones.
- **`components/ui/` is generated.** Don't hand-edit `input.tsx` to change the `md:text-sm`. There is **no `dropdown-menu`** in `components/ui/` yet, so add it with the shadcn CLI.
- **The steps keep `<form>`-free panels, sanitised keystrokes and `replaceById` write-backs.** Every change below is layout only and touches none of them.

## Approach

Each problem is fixed in CSS at the breakpoint where it breaks, leaving the wider layout exactly as it is. There are two breakpoints:

- **`md` (768px) for the admin rail.** At 768px the measured content width (457–472px) is enough beside the rail. Below it, nothing is.
- **`sm` (640px) for everything inside a page:** the table, the ingredient and step rows, the stepper, and the stat bar.

The one JavaScript-shaped piece is the admin drawer, and it stays CSS-toggled. A ☰ trigger rendered with `md:hidden` and the rail with `hidden md:flex` are both always in the HTML. The `Sheet` only mounts its content when opened, and opening is a click, so the server never has to guess the screen size. The drawer reuses the rail's nav list, so the two cannot drift.

The ⋯ menu on the recipe table is the other new interactive piece. It sits beside the desktop icon buttons (hidden below `sm`), calling the same handlers, so publish, unpublish and delete keep one code path.

The recipe pill change is structural, not a style. Wrapping the Ingredients and Method sections in one element and moving the pill to the end of that wrapper makes `position: sticky` keep the pill inside the wrapper. It can only float once the Ingredients card is on screen. That fixes the first-screen overlap at every width with no JavaScript and no browser-version caveat, which is why it beat a scroll-driven fade-in (decision 7).

Why each option won over its alternatives is in [decisions.md](decisions.md). The options as presented, with mockups, are in [assets/mobile-fix-options.html](assets/mobile-fix-options.html).

## Components

- **`app/admin/layout.tsx`**: the shell stacks below `md` (`flex-col md:flex-row`, or equivalent on `SidebarProvider`'s class), and the rail's Suspense fallback card is hidden below `md` too, so it doesn't flash a 224px block on phones.
- **`app/admin/_components/AdminSidebar.tsx`**: the rail is `hidden md:flex`. `sticky top-24` becomes `md:sticky`. The nav groups (`label` + `items`) and the active-row marking move into a piece both the rail and the drawer render. Keep the active-row rules from its docstring: `font-semibold` plus the edge bar, not colour alone.
- **New: admin menu trigger + drawer** (client): a ☰ button, `md:hidden`, opening a `Sheet` from the left with the same nav list. **It must close on navigation.** Close it from the link's click, or on a `usePathname()` change. Next keeps the route you left mounted but hidden, so "the page changed" does not unmount the Sheet. `usePathname()` here is request data on dynamic routes like `/admin/preview/[slug]`, the same reason the rail sits behind `Suspense`, so give the trigger a boundary as well. Where it renders is an open question below.
- **`app/admin/manage/_components/RecipeTable.tsx` + `RecipeRow.tsx`**: below `sm`, the Status and Updated header cells and body cells are `hidden sm:table-cell`, and the Title cell gains a second line (status badge · relative update time) shown only below `sm`. The four icon buttons are `hidden sm:flex`. A ⋯ `DropdownMenu` (`sm:hidden`) offers Edit · Publish/Unpublish · View on site/Preview draft · Delete, each calling the existing handler. Delete still opens the existing confirm dialog. The menu needs the same `stopPropagation` as today's actions group, or a tap toggles the row. The expanded details row's `px-14` padding shrinks below `sm`. Its `colSpan={5}` (and the empty state's) is harmless when only three columns show: a span wider than the table spans all of it.
- **`components/ui/dropdown-menu.tsx`**: added with `npx shadcn add dropdown-menu`. Generated, so not hand-edited afterwards.
- **`app/admin/_components/recipe-wizard/IngredientsPanel.tsx`**: below `sm` each row becomes two grid rows via `grid-template-areas`: amount · unit · controls on top, the name full-width below. The column header row (Amount · Unit · Ingredient) is `hidden sm:grid`, since it no longer lines up. The placeholders carry the meaning. From `sm` up, the current one-line grid is unchanged.
- **`app/admin/_components/recipe-wizard/StepsPanel.tsx`**: below `sm` the number and `RowControls` share a header line, and the instruction, note and `ImageField` take the full width beneath. `ImageField` widens with the column for free, as its placement comment intends. `RowControls` itself does not change.
- **`app/admin/_components/recipe-wizard/Stepper.tsx`**: below `sm`, one row of four tappable icon circles with the connectors the `lg` layout already draws, and one line beneath with the _current_ step's title and status. Completed steps keep the green fill and ✓, and the changed dot keeps its place on the circle. Each circle's button needs an `aria-label` carrying its title and status (e.g. "Ingredients, complete"), because the visible label is gone for the non-current steps. The existing `sm:grid-cols-2` middle layout can go. Check the 640–1023px range still reads well with whatever replaces it.
- **`app/admin/_components/recipe-wizard/RecipeWizard.tsx`**: the green/amber banner shortens to one line below `sm`, with shorter wording and the button kept. The banner logic is unchanged.
- **`components/shared/RecipeArticle.tsx`**:
  - **The pill:** wrap the Ingredients and Method sections in one element and move the `<nav aria-label="Recipe sections">` to the end of it. Its `sticky bottom-5`, `mt-6` and the column's `pb-10` keep their documented jobs. Re-check the rest position against a recipe whose last step is short (`kipsate` was the one that showed the overlap). The `placeholders` branch is unchanged.
  - **The stat bar:** `grid-cols-2` below `sm` for four values, then the existing `BAR_COLUMNS` count from `sm`. The 2×2 needs its hairlines redrawn: a `border-l` on the second column only, plus a `border-t` on the second row. Labels go from `text-[9px]` to about 11px. Check the 1- and 3-value cases (decision 17 of recipe-detail: the column count follows the data).
- **`components/feature/layout/footer/Socials.tsx`**: padding on each link to at least 24×24 (ideally 44), icons unchanged.
- **`SortableHead` in `RecipeTable.tsx`**: the sort button gets `min-h-6` or more padding.
- **Tag input in `recipe-wizard/TagPicker.tsx`**: `text-base` and a taller hit area.
- **`Input` call sites that render at `md+` on touch devices**: override `md:text-sm` back to `md:text-base` where it matters (the `/recipes` search, the admin form fields), rather than editing the generated `input.tsx`. Or regenerate it deliberately if every call site wants it. Decide once, in one place.

## Risks

- **Someone "simplifies" the drawer to shadcn's built-in mobile sidebar.** It looks like less code, but it switches on `useIsMobile()`, renders the desktop rail on the server and jumps after hydration (decision 1). A comment on the trigger should say why it is hand-rolled.
- **The drawer stays open across navigation.** It's invisible in a quick test because the new page renders underneath. Test by opening the drawer, tapping a destination, then pressing Back.
- **Moving the pill changes where it comes to rest.** Recipe-detail decision 9's revisions are the history of exactly this going wrong. Check the last method card on a short-final-step recipe at 360px and at desktop.
- **The ⋯ menu duplicates the actions.** Two renderings of the same four actions can drift: a new action added to one and not the other. Keep both reading one list, or put a comment on each pointing at the other.
- **Below-`sm` rules are easy to break from desktop.** Nothing fails when a later change adds a fixed-width column back. Re-running the audit is the only guard, so the measurements are described under Verification, to be repeated.
- **Real-device-only behaviour.** iOS safe areas (the Filters sheet's bottom button, the pill), zoom-on-focus, and cropping with a finger in `CropDialog` can't be confirmed in desktop Chromium.

## Open questions

- **Where does the ☰ trigger render?** Next to each page title, as mocked, means three places: `AdminPageHeader` (manage, tags) and the two `<h1>` headers inside `RecipeWizard` (create, edit). The preview page may need it too. A single row in `app/admin/layout.tsx` above the content is one place but adds a line to every admin page. Settle it at implementation time and record it in `decisions.md`.
- **`md:text-sm` on shadcn inputs:** override at call sites, or regenerate `input.tsx`/`textarea.tsx` with `text-base` everywhere? It touches every form in the app either way.
- **The stepper between `sm` and `lg`:** does the icon row carry on up to `lg`, or does the current 2×2 stay for tablets?

## Verification

`npm run lint` + `npm run typecheck`, and `npm run build`, since the drawer adds a client component under `/admin`. Then repeat the audit:

- At **360, 390 and 768px**, on every public route, every admin route, and each of the four wizard steps (create and edit):
  - `document.documentElement.scrollWidth - document.documentElement.clientWidth` is 0;
  - no visible `a, button, input, [role=…]` is under 24px in either dimension, excluding `sr-only` inputs and inline text links;
  - no visible text field computes under 16px.
- Recipe page at 390×844: the pill is not on the first screen, it appears when Ingredients does, and it rests below the last step.
- Drawer: opens, marks the active page, closes on tap-through and on Back, and never appears from `md` up.
- On a real iPhone and Android phone: the above, plus safe areas, zoom-on-focus, and photo cropping. Also a glance at dark mode and landscape.

## Assets

- [mobile-fix-options.html](assets/mobile-fix-options.html): every option considered per problem, as phone mockups, with the picks recorded in `decisions.md`.
- [before-admin-manage-390.png](assets/before-admin-manage-390.png): A1, the rail leaving the page 79px at 390.
- [before-ingredients-390-rail-hidden.png](assets/before-ingredients-390-rail-hidden.png): A2, with the rail hidden, the name inputs one letter wide.
- [before-recipe-first-screen-390x844.png](assets/before-recipe-first-screen-390x844.png): P1, the pill over the stat bar.
- [before-stat-bar-360.png](assets/before-stat-bar-360.png): P2, "2 h 30" breaking onto two lines, 9px labels.
