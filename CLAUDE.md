# CLAUDE.md

Personal recipe site ("Chique's Swiet Mofo") — Next.js 16 App Router + Supabase.
Public visitors browse recipes; a single owner logs in to add them.

Rules and traps live here. The reasoning behind them lives in `docs/`, linked per section.

## Commands

`npm run` scripts: `dev` · `build` · `lint` · `typecheck` · `format` · `format:check` · `db:pull` ·
`db:push` · `db:diff` · `db:diff:storage` · `db:types` · `seed`.

- **Run `lint` + `typecheck` before declaring work done.** All four checks pass on a clean tree; keep
  it that way.
- **There is no test suite.** Verify with `npx tsc --noEmit` plus a manual pass in `npm run dev`.
- **`db:pull` and `db:diff` need Docker Desktop actually running**, not merely installed — they build
  a throwaway shadow Postgres and replay every migration into it. If the engine is down they fail at
  `Creating shadow database…`. The first run pulls ~4.8 GB of images; later runs take seconds.
- **"failed to run docker. Docker Desktop is a prerequisite" can mean PATH, not Docker.** If it appears
  _after_ `Creating shadow database…` succeeds, the daemon is plainly fine: the diff step pulls its own
  image, the pull needs `docker-credential-desktop`, and that lives in
  `C:\Program Files\Docker\Docker\resources\bin` — on the machine PATH, but absent from any shell
  started before Docker was installed. Restart the terminal. A shadow container can be left running on
  port 54320 after such a failure and will block the next run; remove it.
- **Every `db:*` script carries `--remote` on purpose — don't drop it.** Since Supabase CLI v3,
  `db diff`, `db pull`, `db push` and `gen types` all default to a _local_ stack this project never
  runs, and die looking for it (`ECONNREFUSED 127.0.0.1:54322`). v2 pointed `push`/`pull` at the
  linked project by default, so old habits and old docs will mislead you. `--linked` is the v2
  spelling: it still works but is deprecated and goes away in v4.
- **`db:diff:storage` runs a different engine than the `db:diff` beside it, and that is the point.**
  It is `--schema storage --use-migra`, because the default pg-delta engine prints
  `No schema changes found` over storage policy drift rather than reporting it. Storage is the only
  schema that needs it; don't "unify" the two commands. The bucket row itself is data, so no engine
  covers it — see [docs/image-storage.md](docs/image-storage.md).
- `npx supabase db query --remote --read-only "select …"` remains the way to inspect _rows_ — see
  [docs/database-workflow.md](docs/database-workflow.md). **Keep `--read-only`**: since CLI v3 a
  hosted query without it needs confirmation, and an agent run refuses it outright.
- **`seed` deletes every recipe in production** and inserts the test recipes in
  `scripts/seed-data.json`, photos included. It exists only while the site has no real content —
  never run it once it does. `npm run seed -- --dry-run` writes nothing. **Its `validate()` and
  `toPayload()` restate `lib/recipes/schema.ts` and the wizard's payload by hand** — change either
  and change the script. Why it is a script, its failure ordering and its traps (cache lag,
  Wikimedia rate limits, photo licensing): [docs/database-workflow.md](docs/database-workflow.md).

## Environment

`.env.local` is required and gitignored — see `.env.example`. Without it every Supabase client
throws at import time and the app will not boot.

Both keys are `NEXT_PUBLIC_*` on purpose: the publishable key is safe client-side, so **row-level
security is the only thing protecting writes.** Do not add a service-role key without a deliberate
discussion.

## Layout

Import alias: `@/*` → repo root.

Each domain gets one folder under `lib/`, with the same three files:

```
lib/<domain>/queries.ts   reads — plain async, cache()'d or "use cache". Never "use server".
lib/<domain>/actions.ts   writes — "use server". Only async functions may be exported.
lib/<domain>/schema.ts    zod schemas + the useActionState state type.
```

`lib/auth/`, `lib/recipes/` and `lib/tags/` all follow it in full; follow the same shape for new domains. Two
exceptions: `lib/images/` holds a single plain module — the shape has no slot for an internal
server-side write that must not become an endpoint; see the storage rule under Auth & permissions
before adding another. And `lib/link-preview/` reads and writes no data at all.
Route-specific **components** colocate under their route in `_components/`, but domain logic does
not — recipes are read from three routes.

Non-obvious files:

- `proxy.ts` — Next 16's renamed middleware; refreshes the Supabase session cookie.
- `types/database.ts` — GENERATED, don't hand-edit. Same for `components/ui/` (shadcn: regenerate).
- `lib/utils.ts` — path must match the `utils` alias in `components.json`. Its `cn` is a re-export
  of shadcn's `cn` package, so a component importing `cn` from `"cn"` (as `shadcn add` writes it)
  and one importing from `@/lib/utils` get the same function. Leave either form alone. Don't bring
  back `clsx`/`tailwind-merge`: `clsx` still compiles, through `class-variance-authority`, but it is
  not a dependency of this project. [Known issue 10](docs/known-issues.md).
- `app/admin/page.tsx` — redirects to `/admin/manage`. **Never link or redirect to `/admin`**; target
  `/admin/manage` directly. The route only survives a hard load — on Vercel, client-router `<Link>`
  navigation and server-action redirects to it both fail, and **it is invisible in dev.** Symptoms
  and cause are in the file's own comment.

`components/feature/` vs `components/shared/` is still being unwound. The target: route-specific
components colocate under their route, leaving `components/` for genuinely cross-route pieces
(`ui/`, the layout chrome, `RecipeCard`).

## Supabase clients — pick correctly

| File                             | Use from                          | Notes                                                                                                                                                           |
| -------------------------------- | --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lib/supabase/server-client.ts`  | server components, server actions | cookie-backed, `await createClient()` — this is the only one that knows who the user is                                                                         |
| `lib/supabase/public-client.ts`  | cached/unauthenticated reads      | no cookies, so it's safe inside `"use cache"`                                                                                                                   |
| `lib/supabase/browser-client.ts` | client components                 | **two approved uses only**: photo uploads (`recipe-wizard/upload.ts`) and the view beacon (`RecipeViewBeacon.tsx`). Don't reach for it to fetch or mutate data. |

**Never use `server-client.ts` inside a `"use cache"` function** — reading cookies there is illegal
in Next 16. That's why `lib/recipes/queries.ts` uses the public client.

All three are typed with `<Database>`, so a misspelled column is a compile error. Keep the generic on
any new client.

## Database

Eight tables — `recipes` (`slug` unique, `published`, …), plus `recipe_steps`, `recipe_ingredients`,
`recipe_images`, `recipe_views` (the home page's per-day view counter), `recipe_slug_history`
(every slug a recipe has given up) and `recipe_tags`, each keyed on `recipe_id`; and `tags`, the
owner's master list that `recipe_tags` links to. **`recipe_images` has no `alt`
column** — it was dropped deliberately, and all three image placements (cover, step photo, grid
card) pass `alt=""` because the accessible name is always adjacent; see
[docs/image-storage.md](docs/image-storage.md). The schema is `supabase/migrations/`;
`types/database.ts` is generated from the live database by `npm run db:types`. There is deliberately
no hand-kept or derived schema document — it detaches from the real schema.

- **`save_recipe(payload jsonb)` is the only write path** for a recipe and its children. Extend it by
  reading another key off the payload, never by adding parameters.
- **`recipe_views` is the exception: not recipe content, and `record_recipe_view()` is its only write
  path** — `security definer` and callable by `anon` on purpose, the opposite of `save_recipe`. No
  role holds a write grant on the table. **Never `updateTag` when a view is recorded**; the home page
  re-ranks through `cacheLife("hours")` in `getPopularRecipes()`. Why:
  [docs/permission-model.md](docs/permission-model.md).
- **`recipe_slug_history` has no write grant either; its only write path is a trigger.**
  `record_recipe_slug_change()` is `security definer`, fires on `recipes` insert or slug change, and
  is callable by nobody — so every write path records a rename, not just the wizard. Don't write
  the table from `save_recipe` or an action. **Both its rules key on `published`:** only a slug given
  up while published is recorded (a draft's working titles never were public), and only a
  _published_ recipe taking a slug deletes its history row — a draft doing so would turn a working
  redirect into a 404. `anon` reads only rows whose recipe is published.
- **Tags: `save_recipe()` owns `recipe_tags`, and two tags are locked.** A recipe's tags travel as
  `payload.tag_ids` and are replaced wholesale; ids of deleted tags drop out through a join rather
  than failing the save. **Vegetarian and Vegan are built in** (`locked`, seeded by
  `20261220120000_recipe_tags.sql`): the write policies refuse to rename or delete them, and the app
  finds them by slug (`lib/tags/schema.ts`) for the cards' leaf, the filter order and the rule that
  **vegan implies vegetarian** — enforced in the wizard _and_ in `save_recipe()`. A locked row makes
  an update or delete match zero rows silently, so tag actions check the returned rows. `anon` sees a
  tag only while it is on a published recipe. [docs/plans/recipe-tags/](docs/plans/recipe-tags/plan.md).
- **Never change structure in the Supabase Table Editor.** A clicked column enters no migration file,
  and drift is caught only when someone runs `npm run db:diff` — nothing warns at the moment of the
  click. The Table Editor is for _rows_ only.
- **Storage needs its own version of that warning, and it is worse.** The `recipe-images` bucket's
  policies are covered only by `db:diff:storage`; the default engine reports _clean_ over drift it
  cannot see, and the bucket row is data that no engine diffs at all. Never touch the bucket or its
  policies in the dashboard — [docs/image-storage.md](docs/image-storage.md) carries the by-hand
  check.
- **Don't write cleanup code for child rows** — `on delete cascade` handles them. **Files are the
  exception and `deleteRecipe` does exactly that**, on purpose: cascade removes the `recipe_images`
  and `recipe_steps` rows and leaves the photos they name in the bucket forever. Read the paths
  _before_ the row delete, remove the files _after_ it, and never fail the action on a storage error
  — [docs/image-storage.md](docs/image-storage.md) explains which way each half-failure has to fall.
  **The second and last file-cleanup path is `lib/images/sweep.ts`** — the wizard removes none —
  scheduled with `after()` by `saveRecipe` and `deleteRecipe`: it collects files nothing references,
  through the `unreferenced_image_paths()` anti-join. That function is `security invoker` — **narrow
  the SELECT policy on `recipe_images` or `recipe_steps` and it starts reporting live photos as
  garbage.** The warning is in the migration.
- **A new table starts with no privileges for `anon` or `authenticated` — its migration must grant
  them.** Supabase's default privileges used to hand both roles ALL on every new table, and `grant`
  only adds, so the initial migration's `grant select … to anon` narrowed nothing: until 2026-12-15
  `anon` held insert, update, delete and truncate on all four tables, behind RLS alone.
  `20261215214044_tighten_grants_restore_storage_select.sql` revoked that and removed those defaults
  for `postgres`. Forgetting a grant now fails as `permission denied for table …`. Don't paper over
  that with `grant all`; grant exactly what
  [docs/permission-model.md](docs/permission-model.md) lists.
- **Don't reintroduce hand-written row types.** `types/recipes.ts` derives from the generated types.

Migration loop, the `db query` escape hatch, destructive-migration gating, and why `save_recipe`
exists: [docs/database-workflow.md](docs/database-workflow.md). Known issues, and how each was closed:
[docs/known-issues.md](docs/known-issues.md).

## The recipe wizard

`/admin/create` is a four-step wizard — Details · Ingredients · Steps · Review & Publish — over the
unchanged write path. `/admin/edit/[id]` is the same wizard in edit mode, filled from the saved
recipe by `fromRecipe()` and saving through `save_recipe()`'s update branch. It is keyed on id, not
slug, because the slug can change during the edit. Full spec and reasoning:
`docs/plans/admin-create-wizard/` and `docs/plans/recipe-edit/`.

Four things are load-bearing and easy to undo by accident:

- **The step is client state, not a route or a query param.** A recipe cannot be saved in pieces, so
  per-step routes would advertise a durability `save_recipe()` does not have.
- **Steps 1–3 contain no `<form>` element; only the Review panel does.** One wrapping form would let
  a habitual Enter after typing the title save a one-field recipe. There is no `onKeyDown` guard —
  the element simply isn't there, which is why nothing _looks_ like it is preventing anything.
- **Each step's ✓ is that step's own `safeParse`** against the per-step schemas in
  `lib/recipes/schema.ts`, run on the payload that will actually be submitted. Never add a second
  notion of "complete" — the first version shipped ticking Details while Prep time held `abc`. Edit
  mode's "changed" (the step dots, Unsaved changes, Discard, the leave prompt) is not one: it
  compares `toPayload` output against the recipe as loaded, and says nothing about validity.
- **That only stays honest because every numeric input is sanitised at the keystroke** — see
  `recipe-wizard/draft.ts`. Add a field with a validation rule and no sanitiser and the tick goes
  green over a value the server rejects. **Nothing enforces this.** Where an invalid state can't be
  sanitised away (a title that slugifies to nothing), the wizard explains it on the panel instead.
  The rule is about _typed values_: `ImageField` has no sanitiser because it has no text input — it
  yields either `null` or a path its own pipeline just built — and `TagPicker`'s text input only
  searches; the value it yields is ids picked from the tag list it was given. Either way the invalid
  state is unreachable by construction. Don't bolt a meaningless sanitiser onto a field with no keystrokes, and don't read
  that carve-out as the rule being optional.

The slug is derived from the title, never editable, and follows it forever — including on edit, where
a rename changes a live URL. **The old URL redirects rather than 404ing:** a trigger on `recipes`
records it in `recipe_slug_history`, and `/recipes/[slug]` looks a miss up there through
`getSlugRedirect()` — cached under the `recipes` tag, so the save's `updateTag` clears a cached
"no redirect" — from **both** `generateMetadata` and the page body. Keep both: the body streams
inside `Suspense`, so its redirect is a client-side one, and only `generateMetadata` — which Next
blocks on for its "HTML-limited bots" (link previewers, Bingbot; **not** Googlebot, which runs JS) —
gives those a real 308. Test with `curl -I -A Bingbot`, never `-A Googlebot`.
[recipe-edit decision 13](docs/plans/recipe-edit/decisions.md). A collision asks for a different
title.

**Photos** — one cover on Details, one per step on Method, each cropped to a square in the browser
and uploaded the moment the crop is confirmed. Three things are load-bearing here too:

- **The draft holds a path, never a `File`.** Uploading eagerly is what keeps the submit one JSON
  blob and one transaction; the alternative — hold the file, upload after the recipe exists — turns
  one atomic write into three independently-failing phases. The cost is orphaned files, which
  `lib/images/sweep.ts` now collects — not instantly, though: an orphan survives a seven-day age
  floor, and nothing is collected at all if the owner stops writing. See
  [docs/image-storage.md](docs/image-storage.md) question 7.
- **Upload write-backs go through `replaceById`, never `replaceAt`.** An upload resolves seconds
  after it starts, and a positional write lands the finished path on whichever step now sits at that
  index — leaving the real one busy forever with Publish disabled and nothing on screen saying why.
  Keystroke handlers stay positional, which is correct for them. That is the whole reason
  `StepDraft` carries an `id`, and why `EMPTY_STEP`/`EMPTY_DRAFT` are `newStep()`/`emptyDraft()`.
- **The wizard deletes no file** — not on ✕, not on replace, not on Start over. On edit the path
  being dropped is one the live recipe still shows until the save, so an immediate delete plus an
  abandoned edit leaves visitors a broken image. Only `deleteRecipe` and `lib/images/sweep.ts`
  remove files in the app (plus `npm run seed`, which wipes test data); the sweep's anti-join can
  never take a referenced one.
  [recipe-edit decision 2](docs/plans/recipe-edit/decisions.md).

**Autosave** — the draft is mirrored to `localStorage` by `recipe-wizard/persist.ts` and restored
on load. **A new `Draft` field must survive that round trip:** change `draftSchema` there with it
and bump `STORAGE_VERSION`. The schema is typed against `Draft`, so a missing _required_ field
fails `typecheck` — but an optional one is stripped on restore without a word, nothing enforces the
bump, and an entry that fails validation is dropped silently. The stored draft expires six days
after it was _started_ because the sweep's `MIN_AGE_MS` is seven; lower one, lower the other.
Restored values go through the keystroke sanitisers — a new sanitised field needs that too.
**It is cleared only when the action wrapper sees the redirect to `/admin/preview/`** — a redirect
remounts the wizard rather than hiding it, and `requireUser()` redirects too, so "the wizard went
away" is not "the save worked". **Edit mode never reads, writes or clears the stored draft.** An
edit save redirects to `/admin/preview/` exactly as a create save does, so drop the mode check in
that wrapper and saving an edit wipes the half-written new recipe waiting in storage. Start over
leaves photos to the sweep; never delete a draft's paths, a saved recipe may share them. See
[docs/plans/wizard-draft-autosave/](docs/plans/wizard-draft-autosave/plan.md).

## Caching & rendering

`next.config.ts` sets `cacheComponents: true`. Cached reads use `"use cache"` + `cacheTag(...)`.

- **Invalidate with `updateTag("recipes")` in server actions** — read-your-own-writes, fresh on the
  same response. `revalidateTag(tag, profile)` only marks entries stale for a later refresh; it's for
  webhooks, not form submissions.
- **Request data fails the build, it doesn't degrade.** Cookie reads, `await params` in a page body,
  a server action bound to `<form action={…}>`, and `usePathname()` on a dynamic route all throw
  `StaticGenBailoutError`. Wrap them in `Suspense` — existing boundaries are load-bearing, not
  decoration.
- **So does `crypto.randomUUID()`, and it isn't request data.** Next patches the non-deterministic
  platform APIs — `randomUUID`, `getRandomValues`, `Math.random`, `Date.now` — and aborts a prerender
  that reaches one without a `Suspense` frame above it. `recipe-wizard/draft.ts` calls it; the
  wizard's client gate now keeps it (and `useActionState`) out of prerender, but the
  `/admin/create` boundary still wraps the whole wizard — a backstop for that, and **required again**
  since the page reads the tag list (`getTags()`, a cookie read) inside it. Don't narrow it.
- **`useSearchParams()` needs `Suspense` too, and the build doesn't check the fallback.** On
  `/recipes` the fallback _is_ the static shell, so it must be the full unfiltered grid — a skeleton
  passes the build and ships a page with no recipes. Dev never shows this; check with `npm run build`
  and view-source. Because the navbar reads cookies, that boundary also renders on the server per
  request, so nothing under it may touch `window` while rendering.
- **There is no route-level escape hatch.** `export const dynamic = "force-dynamic"` is rejected
  under `cacheComponents`. When a build fails this way, `next build --debug-prerender` names the
  component; the default trace usually doesn't.

Cache lifetimes, each request-data trap with the file it bit, and the `/admin` prerender trade-off:
[docs/rendering-and-caching.md](docs/rendering-and-caching.md).

## Link previews

What Discord, WhatsApp and the like show under a shared link to the home page, `/recipes` or a recipe.
Each page's metadata sets the text through `pictureMetadata()`, and the `link-preview.jpg/route.tsx`
beside it draws the picture. The drawings sit in each route's `_components/` and are built from
`components/link-preview/parts.tsx`; fonts, photos and cache headers are `lib/link-preview/draw.ts`.
Traps, none of which raises an error:

- **Every picture's URL carries a version**, because it is cached forever by the CDN and by the chat
  apps. `updated_at` covers recipe edits, and `/recipes` adds the ids of the dishes it shows. **Bump
  `DESIGN_VERSION` (`lib/link-preview/metadata.ts`) when a drawing changes, or when
  `public/frontPicture.jpg` does.** That is also why these aren't Next's `opengraph-image` files,
  whose address is fixed.
- **`/recipes` shows the four most visited dishes, so its picture can change within the hour.** The
  route caches forever only when the requested version is the current ranking; keep that check, or the
  CDN stores the wrong dishes under an old address.
- **The renderer draws WebP as blank space.** Every cover is WebP, so `loadCover()` converts it to JPEG
  first. Don't pass a storage URL straight to its `<img>`.
- **`clip-path` polygons must have no space after their commas**, or the shape is cut to a stub.
- **Album colours are restated as hex** — it knows no CSS variables, and `oklch()` throws. Retune a
  token in `globals.css` and copy it there.

Fonts are TTFs in `assets/link-preview/`; it cannot read the site's woff2. Test with
`curl -A Discordbot`, and open the picture itself — a 200 says nothing about how it looks.

## Auth & permissions

- **Writes** — every mutating action calls `await requireUser()` before touching the database. Keep
  it in every new one. The one exception is deliberate: `checkSlugTaken` runs on a keystroke and
  `requireUser()` redirects, so it uses `getCurrentUser()` and reads nothing it wouldn't show a
  visitor.
- **Pages** — `app/admin/layout.tsx` renders `AdminGate` inside `Suspense`. New owner-only routes go
  under `app/admin/` so the gate covers them; don't repeat the check per page.
- **`/admin` is not hard-gated.** Its shell is flushed before the gate resolves, so an anonymous
  visitor briefly sees admin chrome. Nothing in that shell is private.
- **RLS is the real boundary**, not `requireUser()` — the publishable key ships to every browser, so
  anyone can call the Supabase API as `anon` directly.

**There are two roles, not three: visitor and admin.** Every logged-in account is an admin. Write
policies are `using (true)` — except the locked-tag policies on `tags`, which restrict _which rows_
(not who; see Database) — and no table has a `user_id` — recipes are not owned by an account.
**Don't "fix" this by adding one.** The consequence: **public signups must stay disabled in Supabase
Auth**, because account creation is the only admission control.

Full model, including the rebuild path if personal accounts are ever added:
[docs/permission-model.md](docs/permission-model.md).

**Storage is a second policy surface, and it already has four policies** — since 2026-08-08, in
`supabase/migrations/20260808140816_recipe_images_storage.sql`. Select, insert, update and delete on
`storage.objects`, each `to authenticated` and each scoped by `bucket_id = 'recipe-images'`; `anon`
gets nothing, because the public bucket serves bytes without touching that table. **Don't add a fifth
migration granting what is already granted** — duplicate policies under fresh names show up as
permanent drift in `npm run db:diff:storage` — and don't add them by clicking, per the Database rule
above. The select policy is load-bearing for _deletes_ and for the orphan sweep's `.list()`, not
decoration: [docs/image-storage.md](docs/image-storage.md). **It went missing in production once**
while its migration still read as applied, and every remove silently did nothing until
`20261215214044_tighten_grants_restore_storage_select.sql` restored it under the same name — so
_applied_ is not _present_. Check live with `pg_policies`, not by reading the migration.

**`lib/images/sweep.ts` must never become a server action**, and nothing in it may be re-exported
from a `"use server"` file. Every export from one compiles to a public HTTP endpoint, and this one
deletes files — not creating the endpoint beats defending it. It is why `lib/images/` is a
folder under `lib/` without the queries/actions/schema trio; that is deliberate, not an omission.
Its `after()` in `saveRecipe` also has to stay **above** the `redirect()`, which throws: below that
line it never registers, and nothing reports it.

## Conventions

- Grouped import comments, in this order: `// import lib`, `// import actions`,
  `// import components`, `// import types`, `// import styles`
- Prettier: `printWidth: 200`, double quotes, semicolons, `trailingComma: "es5"`, LF. **Long JSX
  lines stay on one line** — that's intentional, not sloppy formatting.
- Server components by default; add `"use client"` only where state or effects are needed.
- Server actions validate with zod and return `{ error?: string }` for `useActionState` (see
  `lib/auth/actions.ts`); they `redirect()` on success. Only async functions may be exported from a
  `"use server"` file — schemas and types go in a sibling `schema.ts`.
- **Auth reads are not server actions.** `lib/auth/queries.ts` wraps `getCurrentUser` in React's
  `cache()` so navbar, footer and pages share one `auth.getUser()` per request.
- Tailwind v4 (CSS-first, no `tailwind.config`). Use the semantic tokens from `app/globals.css`
  (`bg-foreground/5`, `text-foreground`) rather than raw colors.
- Page shell pattern: `<section>` wrapper → header → `max-w-7xl mx-auto px-6 py-12` body. On the
  public pages a header band must tint with `transparent`, never end in `--background` — that paints
  a cream slab over the kraft (`RECIPE_BAND_TINT`); `/recipes` drops the band for a `PaperStrip`
  title. Admin pages open with `AdminPageHeader` (no band) — keep new ones on it. **The public pages
  are a scrapbook album:** the decoration kit is `components/scrapbook/`, its rules are in
  [docs/plans/scrapbook-album-theme/](docs/plans/scrapbook-album-theme/plan.md). **`/admin` shares
  the kraft page but none of the decoration:** its layout is the public `max-w-7xl px-6` frame, and
  everything on the kraft is a white card (the rail, the table, the wizard panels) — so an admin page
  adds no frame or padding of its own, and draws no full-bleed band or tinted slab. `/dev` alone
  opts out of the kraft, by rendering `<PlainPage />` — **never a bare `data-plain-page`
  attribute:** Next keeps a route you left in the DOM, hidden, and the attribute would keep matching.
- **Phone layout is chosen by CSS breakpoints, never by JavaScript.** Don't import
  `hooks/use-mobile.ts` (`useIsMobile`) or branch on `matchMedia`/`window.innerWidth` to decide what
  renders: the server has no viewport, so every phone gets the desktop markup and then a jump. That
  hook exists only for shadcn's `Sidebar`, whose mobile mode `/admin` deliberately doesn't use; its
  phone drawer is the CSS-toggled `AdminMobileNav`. Phone-width changes go below `sm` (or `md` for
  the admin rail). Re-run the audit in
  [docs/plans/mobile-friendly/plan.md](docs/plans/mobile-friendly/plan.md) after touching a layout.
- **On touch devices every form field renders at 16px, whatever its classes say.** An unlayered
  `@media (pointer: coarse)` rule in `app/globals.css` stops iOS zooming in on focus, and it beats
  any Tailwind `text-*` on an input, textarea or select. That's deliberate; a field that must differ
  on touch needs that rule changed, not a stronger class.
- Filenames are inconsistent (`heroSection.tsx` vs `RecipeCard.tsx`). Prefer PascalCase for new
  files; don't churn existing ones.

The import-comment and filename conventions are both under review. Until that's settled, follow them
as written rather than drifting.

## Toolchain gotchas

Each of these reads like a bug in your code and isn't — details in
[docs/toolchain.md](docs/toolchain.md).

- **Next's own docs ship with it, matched to the installed version:** `node_modules/next/dist/docs/`
  (`index.md` to browse, `llms.txt` as an index). This Next is newer than most training data — read
  the relevant page there before using an API you are not sure of, rather than trusting memory.

- **ESLint 10 runs only through `eslint-config-next`'s compat shim** (≥ 16.5). `eslint-plugin-react`
  itself still crashes on ESLint 10 without it. `npm ls` reporting `invalid` eslint peers is expected.
  A `getFilename is not a function` crash means pin back to `eslint@^9.39`.
- **TypeScript is `~6.0`, not `^6`.** `typescript-eslint` caps it at `<6.1.0`; a caret would drift
  past that on `npm update`. TS 7 typechecks and builds, but lint crashes — `typescript-eslint` needs
  the JS compiler API TS 7 dropped.
- **Never run `npm audit fix --force`** — it proposes installing `next@9.3.3`.
- **Restart `next dev` before believing a 500.** Turbopack's dead-worker error swallows the real one
  and 500s every route.
- **A sick `.next` can silently drop Tailwind utilities** — correct `class` attributes, no styling.
  `rm -rf .next` fixes it; `npm run build` is unaffected, which is how you tell. Don't make clearing
  `.next` a habit.
- Run `npm run format` before committing. `package-lock.json` is in `.prettierignore` on purpose.
