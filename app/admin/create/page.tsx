// import lib
import { Suspense } from "react";
import { getTags } from "@/lib/tags/queries";

// import components
import RecipeWizard from "@/app/admin/_components/recipe-wizard/RecipeWizard";
import WizardSkeleton from "@/app/admin/_components/recipe-wizard/WizardSkeleton";

/**
 * The wizard lives in app/admin/_components/ rather than under this route because editing will
 * reuse it from a sibling route later.
 *
 * The Suspense boundary is a backstop now, and was load-bearing until the draft autosave: two
 * independent things each failed the build without it. There is no route-level escape either way —
 * `export const dynamic` is rejected outright under cacheComponents — so the boundary was the
 * mechanism. What used to reach the prerender:
 *
 * 1. The server action. With `cacheComponents: true` the action bound to `<form action={…}>`
 *    counts as request data, and reaching it while prerendering the shell fails the build.
 *    Decision 12 moved the `<form>` element itself down to the wizard's Review panel, but the
 *    boundary stays here: `useActionState` is called at the wizard's root, where the draft lives,
 *    so the action is referenced the moment anything renders at all.
 *
 * 2. `crypto.randomUUID()`. The wizard's `useState(() => emptyDraft())` reaches `newStep()`,
 *    which minted a uuid during the client prerender pass. Next patches the non-deterministic
 *    platform APIs under cacheComponents and aborts the prerender on one, and only a Suspense
 *    frame above the caller forgives it — "used `crypto.randomUUID()` inside a Client Component
 *    without a Suspense boundary above it".
 *
 * So don't narrow this toward the Review panel that actually submits, even after the action moves
 * or goes away: reason 2 points at `RecipeWizard`, a file with no request data in it. See the trap
 * table in docs/rendering-and-caching.md.
 *
 * Since the draft autosave, `RecipeWizard` renders `WizardSkeleton` until it is in the browser, so
 * neither is reached while prerendering any more. Keep the boundary anyway, and don't narrow it:
 * without it that client gate silently becomes the only thing keeping the build passing, and the
 * next change to the gate would find out the hard way.
 *
 * Since recipe tags it is load-bearing again, for a third reason: the picker's tag list comes from
 * `getTags()`, which reads cookies (only `authenticated` sees a tag no published recipe uses yet).
 * That read lives in `CreateContent`, inside the boundary.
 */
async function CreateContent() {
  const tags = await getTags();

  return <RecipeWizard tags={tags} />;
}

export default function CreateRecipesPage() {
  return (
    <div className="flex-1">
      <Suspense fallback={<WizardSkeleton />}>
        <CreateContent />
      </Suspense>
    </div>
  );
}
