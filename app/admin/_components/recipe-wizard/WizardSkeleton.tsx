// import components
import { Skeleton } from "@/components/ui/skeleton";

/**
 * What the wizard looks like before it can render: shared by the create page's `Suspense` fallback
 * and `RecipeWizard`'s own client gate, which waits for the browser before reading the stored draft.
 * One component, so the two moments look like one loading state rather than two different ones.
 *
 * Shaped like the wizard's own blocks — heading and subtitle, stepper card, status banner, panel and
 * preview rail — with their margins, so the swap does not shift the page.
 */
export default function WizardSkeleton() {
  return (
    <div role="status" aria-busy="true" className="mx-auto w-full max-w-7xl px-6 pt-6 pb-8">
      <span className="sr-only">Loading the recipe creator</span>
      <div className="mb-6 space-y-1">
        <Skeleton className="h-8 w-52" />
        <Skeleton className="h-5 w-48" />
      </div>
      <Skeleton className="mb-6 h-40 w-full lg:h-21" />
      <Skeleton className="mb-5 h-12 w-full" />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.85fr)_minmax(19rem,0.95fr)]">
        <Skeleton className="h-96 w-full" />
        <Skeleton className="hidden h-96 w-full lg:block" />
      </div>
    </div>
  );
}
