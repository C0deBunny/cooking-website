// import lib
import { Suspense } from "react";

// import components
import TagManagerSection from "./_components/TagManagerSection";
import TagManagerSkeleton from "./_components/TagManagerSkeleton";
import AdminPageHeader from "../_components/AdminPageHeader";

/**
 * Manage tags: the master list, as list + detail (docs/plans/recipe-tags, decision 10). Tags are
 * created, renamed and deleted here and nowhere else — the wizard only picks existing ones
 * (decision 4).
 *
 * The header is static and flushes immediately; only the list waits on the read, which is
 * cookie-backed and so has to sit below a Suspense boundary under `cacheComponents` — see
 * TagManagerSection. The header has no action button: creating is the field at the top of the list,
 * where the new tag appears.
 */
export default function ManageTagsPage() {
  return (
    <section className="w-full flex-1 text-foreground">
      <AdminPageHeader title="Manage tags" description="The vocabulary recipes get filed under." />

      <div className="mt-8">
        <Suspense fallback={<TagManagerSkeleton />}>
          <TagManagerSection />
        </Suspense>
      </div>
    </section>
  );
}
