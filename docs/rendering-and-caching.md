# Rendering & caching

Why this project is full of `Suspense` boundaries, how cache invalidation works, and why a page you
leave keeps its state. Everything here follows from one line in `next.config.ts`:

```ts
cacheComponents: true;
```

Companion to [permission-model.md](permission-model.md) (which explains why the `/admin` gate is not
the real security boundary).

## `"use cache"` and cache lifetimes

Cached data functions use `"use cache"` plus `cacheTag(...)` — see `lib/recipes/queries.ts`.

Without an explicit `cacheLife`, entries use the `"default"` profile: **stale 5m, revalidate 15m, no
expiry**. `npm run build` prints the window per route, so a route showing `Revalidate 15m` is cached.
That build output is the quickest way to confirm caching is actually on for a route rather than
assuming it from the source.

Two reads in `lib/recipes/queries.ts` set their own:

- **`getPopularRecipes()` uses `cacheLife("hours")`**, because recording a view must never call
  `updateTag`. The ranking catches up by itself, at most hourly.
- **`getPopularRecipes()` and `getSlugRedirect()` drop to `cacheLife("minutes")` when their query
  fails.** Both return a fallback instead of throwing, and `"use cache"` stores that fallback like any
  other answer. The short lifetime stops one failed request from being served as the truth for long.
  Do the same in any cached read that swallows an error.

A cached function may not read cookies, which is why `lib/recipes/queries.ts` uses
`lib/supabase/public-client.ts` rather than the cookie-backed server client.

## Invalidating from a mutation — Next 16 split the API

Picking the wrong one of these is silent: the page just serves stale data.

- **`updateTag("recipes")` — server actions only, read-your-own-writes.** The value is fresh on the
  same response, so a form submitter sees their own change. This is what you want for nearly every
  mutation in this project. `lib/recipes/actions.ts` calls it after `save_recipe` returns; follow
  that. `lib/tags/actions.ts` uses the same `recipes` tag, because the cached recipe reads carry tag
  labels and slugs.
- **`revalidateTag("recipes", profile)` — marks entries stale for a later background refresh.** The
  second argument is **required** in Next 16, and it does not guarantee freshness on the next read.
  For webhooks and external syncs, not form submissions.
- **`revalidatePath("/admin/manage")` — refreshes one route's entry in the client router cache.**
  Needed for pages that are _uncached_, so no tag covers them. `togglePublished` and `deleteRecipe`
  call it **alongside**
  `updateTag` and both are load-bearing: `updateTag` kills the cached public reads, without which a
  freshly published recipe stays missing from `/recipes` for the revalidate window, while
  `revalidatePath` is what stops the manage-page row re-rendering its pre-click state. The tag
  actions make the same pair of calls, with `/admin/tags` as the path.

A tag and a path are not alternatives — a mutation that changes both a cached read and an uncached
admin view needs both calls. See the comment above `togglePublished` in `lib/recipes/actions.ts`.

## Request data fails the build, it doesn't merely degrade

Under `cacheComponents`, reading request data in something that would otherwise be prerendered is a
**build error** (`StaticGenBailoutError`), not a slow path. All of these were hit while building the
recipe pages — the last one is not request data at all, but fails the same way and is fixed the same
way:

| What                                         | Where it bit                                                                                                                                        |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cookie reads                                 | a bare `await requireUser()` at the top of `app/admin/layout.tsx`                                                                                   |
| `await params` in a page body                | `app/recipes/[slug]/page.tsx` — deliberately **not** `async`; it passes the promise to a Suspended child                                            |
| A server action bound to `<form action={…}>` | `app/admin/create/page.tsx`                                                                                                                         |
| `usePathname()` in a client component        | `AdminNavList` (the /admin rail) and `AdminMobileNav` (its phone drawer)                                                                            |
| `crypto.randomUUID()` while rendering        | `recipe-wizard/draft.ts` — `newStep()`, reached from `RecipeWizard`'s `useState(() => emptyDraft())` initialiser (until the autosave's client gate) |
| `useSearchParams()` in a client component    | `app/recipes/_components/RecipeBrowser.tsx` — inside a `Suspense` whose fallback is the full recipe grid, see below                                 |

Four of those are worth expanding, because the cause is not where the symptom is:

- **The create page's boundary has to wrap the whole wizard**, even though the `<form>` is four
  levels down in the Review panel. `useActionState` is called at the wizard's root, where the draft
  lives, so the action is referenced as soon as anything renders.
- **`usePathname()` is harmless on a static route and request data on a dynamic one.**
  `AdminSidebar` (whose list is now `AdminNavList`, beside the phone drawer `AdminMobileNav`, each
  in its own boundary) only became a build blocker once `/admin` gained its first `[slug]` child — so a
  component that has always been fine can start failing because a _sibling route_ was added.
- **`crypto.randomUUID()` is not request data and is treated as if it were.** Under `cacheComponents`
  Next patches the whole class of non-deterministic platform APIs — `Math.random()`, `Date.now()` and
  `new Date()`, `crypto.getRandomValues()`, and `crypto.randomUUID()` from both `node:crypto` and the
  web crypto global — so a prerender cannot bake in a value that was never meant to be stable. The
  patches live in `node_modules/next/dist/server/node-environment-extensions/`, and each routes
  through one `io()` helper that aborts the in-flight prerender. On the client pass the abort is
  phrased as "used `crypto.randomUUID()` inside a Client Component without a Suspense boundary above
  it", and that sentence is the entire rule: **a `Suspense` frame above the caller is the only thing
  that forgives the call.** There is no way to opt an individual call out.

  This was the create page's _second_ reason for its boundary, independent of the server action.
  `emptyDraft()` mints an id for the first step, so the wizard's root called `randomUUID()` the
  moment it rendered. Narrowing the boundary down to the Review panel that actually submits — which
  looks like the tidier place for it — failed the build on this instead, pointing at
  `RecipeWizard`, a file with no request data in it at all.

  **Since the draft autosave, neither reason is reached while prerendering.** `RecipeWizard` renders
  `WizardSkeleton` until a `useSyncExternalStore` check says it is in the browser, so the server and
  hydration passes never reach `emptyDraft()` or `useActionState`. The boundary is kept as a
  backstop: without it, that client gate would silently become the thing keeping the build green.
  **And since recipe tags it is required again:** the page reads the tag list with `getTags()`, a
  cookie-backed read, inside the boundary (`CreateContent`).

- **`useSearchParams()` passes the build with the wrong fallback, and then ships an empty page.**
  The build only insists that a `Suspense` boundary exists; it says nothing about what the fallback
  holds, and dev never suspends on it at all. On `/recipes` the fallback _is_ the static shell —
  what every visitor receives first — so it must be the full unfiltered grid, never a spinner or a
  skeleton copied from `app/admin/manage/page.tsx`. Check with `npm run build` and view-source on
  `.next/server/app/recipes.html`, not in `npm run dev`. Two further consequences:
  - **Where the boundary renders depends on the layout, not on the page.** Next's docs say a
    `useSearchParams` boundary renders in the browser only — but only when the rest of the route
    is prerendered. The navbar reads cookies, so every route here has request data somewhere, and
    the boundary is rendered on the server per request with the real search params instead (a
    postponed hole in the `.html`, no `BAILOUT_TO_CLIENT_SIDE_RENDERING`). So a component under it
    must not read `window` or `localStorage` while rendering — it would throw on the server — and
    were the layout ever to stop reading cookies, the fallback would become the page's only HTML.
  - **Writing the URL back with `history.replaceState` needs a debounce.** Safari throws past 100
    calls in 10 seconds, and Next's patched `replaceState` doubles each call. `RecipeBrowser` also
    compares the address bar with the last string it _wrote_, not with its state, to tell its own
    writes from someone else's navigation — `useSearchParams` reflects a `replaceState` only inside
    a later transition, so comparing against it eats keystrokes.

**There is no route-level escape hatch.** `export const dynamic = "force-dynamic"` is rejected
outright with "not compatible with `nextConfig.cacheComponents`". `Suspense` is the mechanism.

When a build fails this way, `next build --debug-prerender` names the component and line; the default
trace usually doesn't.

## Pages you leave are hidden, not unmounted

The same flag changes what client navigation does. Under `cacheComponents`, Next hides the page you
navigate away from with React's `<Activity>` (`display: none`, DOM kept) instead of unmounting it,
for up to three routes before the oldest is evicted. `useState`, input values and scroll position
all survive in-app navigation — a sidebar link, Back/Forward — and only a hard load starts fresh.
That is why the recipe wizard's draft already survived leaving the page before it had any autosave;
`localStorage` only had to cover reloads. Verified in the browser on 2026-12-18.

Three consequences matter in this repo, all around the recipe wizard:

- **A redirecting server action remounts, it does not just hide.** Next delivers the redirect as a
  rejected action; `RedirectErrorBoundary` catches it and remounts the calling subtree inside the
  page's Activity (`server-action-reducer.js`: "the error boundary will remount the tree"). So
  resetting state after a redirecting submit must not rely on hide-vs-remount ordering — a fresh
  copy can read `localStorage` before the old copy's cleanup has cleared it. The wizard clears
  persistent state in the action wrapper instead, at the moment it sees the success redirect
  (matched on the error's `digest`, destination `/admin/preview/…`), before rethrowing. A
  `useLayoutEffect` cleanup gated on a `saved` ref still resets the in-memory draft, for an instance
  that is hidden rather than remounted. And a redirect is not proof of success — `requireUser()`
  redirects to `/` on a dead session — so match the destination, not the fact of a redirect.
- **Effects re-run every time a hidden page is revealed**, not only on mount (and Strict Mode adds a
  run in dev). An empty dependency array does not make an effect once-only; anything that must
  happen once, like the wizard's "draft restored" toast, needs a ref guard. Cleanups run on hide, too.
- **Initial state from server data goes stale on reveal.** `app/admin/edit/[id]/page.tsx` loads a
  recipe and hands it to the wizard, whose `useState` reads it once. Save, then come back through
  Back or the sidebar, and Activity reveals the old instance still holding the pre-save draft — even
  when the server sends the new row (the save's `updateTag` purges the client router cache, so it
  does). New props never reach a `useState` initialiser. The fix is `key={recipe.updated_at}`: a changed row
  is a different key, so React remounts instead of revealing. Any new page that seeds client state
  from a row needs the same key, on whatever column changes on write.

Hidden pages also stay in the DOM, so a browser script's selector can match an element on a page
that isn't showing. Prefer role-based locators, which skip hidden content.

Details and patterns: `node_modules/next/dist/docs/app/guides/preserving-ui-state.md`. The wizard's
use of it: [docs/plans/wizard-draft-autosave/](plans/wizard-draft-autosave/plan.md).

## The `/admin` prerender trade-off

`app/admin/layout.tsx` renders `_components/AdminGate.tsx` — a `requireUser()` side-effect component
that returns `null` — inside `Suspense`. That keeps the build green, and the cost was accepted
deliberately:

`/admin` stays partially prerendered, so its shell is flushed before the gate resolves, and the
redirect arrives as a client-side `replace` to `/`. **An anonymous visitor sees admin chrome for a
moment.** Nothing in that shell is private — it is the sidebar rail plus each page's static band and
loading skeleton — but it means you should not describe `/admin` as hard-gated.

Hardening it is not a config switch: per the section above there is no route-level opt-out, and
moving the gate out of its `Suspense` fails the build. The candidate is a redirect for anonymous
`/admin/*` requests in `proxy.ts`, which runs before anything renders and already reads the session
cookie. Untried here, and it would make the proxy a second gate to keep in step with `AdminGate`.
