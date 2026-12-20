// import components
import { Skeleton } from "@/components/ui/skeleton";

/**
 * The Suspense fallback, shaped like the two panes so nothing jumps when the tags arrive: the
 * create field and two groups of rows on the left, a title, a field and a recipe list on the right.
 */
export default function TagManagerSkeleton() {
  return (
    <div className="grid overflow-hidden rounded-xl border border-border bg-card md:min-h-[30rem] md:grid-cols-[17rem_minmax(0,1fr)]">
      <div className="flex flex-col gap-2 border-b border-border p-3.5 md:border-r md:border-b-0">
        <Skeleton className="h-8 w-full" />

        {[2, 4].map((rows, group) => (
          <div key={group} className="space-y-1">
            <Skeleton className="mx-2.5 mt-3 mb-2 h-3 w-16" />
            {Array.from({ length: rows }).map((_, index) => (
              <div key={index} className="flex items-center justify-between px-2.5 py-2">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-3 w-4" />
              </div>
            ))}
          </div>
        ))}
      </div>

      <div className="space-y-6 p-6">
        <Skeleton className="h-7 w-40" />
        <div className="max-w-md space-y-2">
          <Skeleton className="h-4 w-12" />
          <Skeleton className="h-8 w-full" />
        </div>
        <div className="max-w-md space-y-2">
          <Skeleton className="h-3 w-28" />
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-4 w-56" />
          ))}
        </div>
      </div>
    </div>
  );
}
