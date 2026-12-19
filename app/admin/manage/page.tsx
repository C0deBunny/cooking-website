// import lib
import { Suspense } from "react";

// import components
import Link from "next/link";
import { Plus } from "lucide-react";
import RecipeTableSection from "./_components/RecipeTableSection";
import TableSkeleton from "./_components/TableSkeleton";
import { Button } from "@/components/ui/button";
import AdminPageHeader, { HEADER_ACTION_CLASS } from "../_components/AdminPageHeader";

/**
 * The header is static and flushes immediately; only the table waits on the read. That
 * split is required rather than cosmetic — the read is cookie-backed, and under
 * `cacheComponents: true` awaiting it here would fail the build. See RecipeTableSection.
 *
 * The recipe count deliberately isn't in the band: it would need the data, which would drag the
 * band behind the boundary too. It sits in the controls strip instead, directly above the table
 * it describes.
 */
export default function ManageRecipesPage() {
  return (
    <section className="w-full flex-1 text-foreground">
      <AdminPageHeader
        title="Manage recipes"
        description="Every recipe, drafts included."
        actions={
          <Button asChild className={HEADER_ACTION_CLASS}>
            <Link href="/admin/create">
              <Plus />
              New recipe
            </Link>
          </Button>
        }
      />

      <div className="mt-8">
        <Suspense fallback={<TableSkeleton />}>
          <RecipeTableSection />
        </Suspense>
      </div>
    </section>
  );
}
