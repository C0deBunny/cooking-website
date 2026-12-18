"use client";

// import lib
import { useEffect, useRef } from "react";

/**
 * Counts one view of a recipe, for the home page's "most visited this month" hand. Renders nothing.
 *
 * An effect, not a server `after()` in the page (decision 12). An effect only runs in a real
 * browser, so crawlers, link-preview bots and `<Link>` prefetches never count; an `after()` would
 * count all of them, and would stop counting without a word the day someone adds
 * `generateStaticParams`, because it would then run only at build.
 *
 * Every guard below looks optional, and each one is there for a trap:
 *
 * - **Production deployment only — `NEXT_PUBLIC_VERCEL_ENV`, not `NODE_ENV`.** There is one Supabase
 *   project, so a `npm run dev` visit would count in production data (twice, under StrictMode).
 *   `NODE_ENV` is the wrong gate: preview deployments and a local `next start` are production builds
 *   too, and on a preview domain the owner is not signed in, so the next guard would not catch them.
 * - **Once per mount of a recipe, not once per show.** Under `cacheComponents` a page you leave is
 *   kept in a hidden `<Activity>`, and its effects re-run when it is shown again — so Back to a
 *   recipe would count it twice. The ref remembers the last id counted and outlives hide and show
 *   (Next's `preserving-ui-state` guide, "Tracking whether an Effect has run before"). It holds the
 *   id rather than a boolean so a navigation to a *different* recipe that reuses this instance still
 *   counts.
 * - **The client is imported inside the effect.** A static import would put supabase-js in the
 *   recipe page's first load, for a call nobody waits on.
 * - **The owner's own visits don't count.** `getSession()` reads the local session; it only touches
 *   the network to refresh an expired token, which is harmless here. That is fine because this is
 *   not a security decision — the rpc would accept the call either way.
 * - **Fire and forget, every error swallowed.** A counter that fails must not surface on a recipe
 *   page. The rpc itself counts only published recipes, so a draft or a made-up id counts nothing.
 *
 * **Never follow the rpc with `updateTag`.** The home page re-ranks through `cacheLife("hours")` in
 * `getPopularRecipes()`; tagging on a view would throw away every cached recipe read on every visit.
 *
 * This is the browser client's second approved use, after photo uploads (CLAUDE.md, clients table).
 */
export default function RecipeViewBeacon({ recipeId }: { recipeId: number }) {
  const countedRef = useRef<number | null>(null);

  useEffect(() => {
    if (process.env.NEXT_PUBLIC_VERCEL_ENV !== "production") return;
    if (countedRef.current === recipeId) return;

    countedRef.current = recipeId;

    void (async () => {
      try {
        const { createClient } = await import("@/lib/supabase/browser-client");
        const supabase = createClient();

        const { data } = await supabase.auth.getSession();
        if (data.session) return;

        await supabase.rpc("record_recipe_view", { p_recipe_id: recipeId });
      } catch {
        // Deliberately silent: see "fire and forget" above.
      }
    })();
  }, [recipeId]);

  return null;
}
