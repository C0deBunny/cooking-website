// import lib
import { useEffect, useRef } from "react";

// import components
import RecipeArticleCompact from "@/app/admin/_components/recipe-wizard/RecipeArticleCompact";
import { Card } from "@/components/ui/card";

// import types
import type { RecipeView } from "@/types/recipes";

/**
 * The while-you-type preview, and **deliberately not the component the public page renders.**
 *
 * It used to be: this rail and the two recipe routes shared one `RecipeArticle`, on the argument
 * that a second renderer is the drift problem in its purest form (decisions 7 and 15 of the wizard
 * plan). The detail-page overhaul changed what that costs. The redesign is built for a full reading
 * column — a hero object welded to a square cover, two bordered cards, a floating navigator — and
 * none of it survives a ~300px rail: the cards would render `bg-card` inside this `Card`, white on
 * white with borders as the only separation, and the navigator would float over a box that never
 * scrolls. So the rail keeps the old article, moved to `RecipeArticleCompact` beside this file
 * rather than rewritten, and the Review & Publish panel — full width, and the actual fidelity
 * checkpoint before publishing — is where the new design is checked (decisions 1 and 20).
 *
 * The drift that remains is real but narrower, and it is *content*, not looks: a field added to
 * `RecipeView` has to reach both renderers or this preview starts omitting something that is about
 * to be saved. The warning for that lives on `RecipeView` in `types/recipes.ts`.
 *
 * **Not rendered below 1024px.** `/admin` is already desktop-first — `AdminSidebar` is
 * `collapsible="none"` with a fixed 16rem rail that never collapses — so there is no narrow
 * layout to fit this into, and a `Sheet` would be a second rendering path to maintain for a
 * screen used at a desk.
 *
 * The mockup also dimmed the two sections that did not match the current step. That was flagged
 * as adjustable, and it is dropped: dimming two thirds of a preview reads as broken rather than
 * focused, and doing it would mean either giving the article a wizard-shaped prop or styling its
 * internals from out here. Scrolling to the section says the same thing and costs neither.
 *
 * `top-16` is the navbar's height, not a taste: `Navbar` is `sticky top-0 z-40 h-16` on every route
 * and its own comment says *"Change it and grep top-16."* This stuck at `top-6` for a while and
 * nobody saw it, because on a short draft the rail does not stick at all — `items-start` sizes the
 * grid container to its tallest child and the rail *is* that child, so it has zero travel. Around
 * seven steps in, `roomToStick` becomes ~680px, sticky engages, and 40px of the rail — the whole
 * "Live preview" line — disappears behind the navbar. Verify this with a long draft or you are
 * verifying nothing.
 */
export default function PreviewRail({ recipe, step }: { recipe: RecipeView; step: number }) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;

    // The ids come from RecipeArticleCompact's own aria-labelledby, so they are part of its markup
    // contract rather than something reached into — and that contract now binds the moved file, not
    // the shared article. Both renderers carry the pair, which is safe because they never mount
    // together: RecipeWizard renders this rail only when step !== 3 and ReviewPanel only when
    // step === 3, so no duplicate id is reachable. Step 0 is the header, which is the top.
    const target = step === 1 ? container.querySelector("#ingredients-heading") : step === 2 ? container.querySelector("#steps-heading") : null;

    container.scrollTo({ top: target instanceof HTMLElement ? Math.max(0, target.offsetTop - 16) : 0, behavior: "smooth" });
  }, [step]);

  return (
    <Card className="sticky top-16 hidden gap-0 py-0 lg:block">
      <div className="border-b border-border px-4 py-3">
        <p className="text-sm font-semibold">Live preview</p>
        <p className="text-xs text-muted-foreground">This updates as you fill in the form.</p>
      </div>

      {/* relative, because the scroll maths above reads offsetTop against this container. */}
      <div ref={scrollRef} className="relative max-h-152 overflow-y-auto">
        <RecipeArticleCompact recipe={recipe} placeholders />
      </div>
    </Card>
  );
}
