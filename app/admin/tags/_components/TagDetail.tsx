// import lib
import { Lock } from "lucide-react";
import { isDietSlug, VEGAN_SLUG, VEGETARIAN_SLUG } from "@/lib/tags/schema";

// import components
import Link from "next/link";
import DeleteTagSection from "./DeleteTagSection";
import RenameTagField from "./RenameTagField";
import DietIcon from "@/components/shared/DietIcon";
import { Badge } from "@/components/ui/badge";

// import types
import type { TagWithRecipes } from "@/lib/tags/queries";

/**
 * The right pane: the selected tag. One of the owner's tags gets a rename field, its recipes and a
 * delete section; a built-in one gets the same recipe list behind a read-only note, and no controls
 * at all — the database would refuse them anyway (decision 11).
 *
 * Deliberately absent: the slug, and any `?tag=` address (decision 10). The owner names tags; the
 * address is derived and is nobody's business on this page.
 */

/** What a built-in tag's note adds about the vegan rule (decision 12), from each side of it. */
const BUILT_IN_NOTE: Record<string, string> = {
  [VEGETARIAN_SLUG]: "Recipes with it show a green leaf on their card. Every vegan recipe carries Vegetarian too, so they are listed here as well.",
  [VEGAN_SLUG]: "Recipes with it show a green sprout on their card. Every vegan recipe is tagged Vegetarian too.",
};

function recipeCount(count: number) {
  return count === 1 ? "1 recipe" : `${count} recipes`;
}

function TagRecipes({ tag }: { tag: TagWithRecipes }) {
  const { recipes } = tag;

  return (
    <div>
      <h3 className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{recipes.length > 0 ? `Used on ${recipeCount(recipes.length)}` : "Not used yet"}</h3>

      {recipes.length > 0 ? (
        <>
          <ul className="max-w-md space-y-1.5">
            {recipes.map((recipe) => (
              <li key={recipe.id} className="flex items-center justify-between gap-3 text-sm">
                <Link
                  href={`/admin/edit/${recipe.id}`}
                  className="-my-0.5 min-w-0 truncate rounded-sm py-0.5 underline underline-offset-3 outline-none hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  {recipe.title}
                </Link>
                {!recipe.published && (
                  <Badge variant="outline" className="shrink-0">
                    Draft
                  </Badge>
                )}
              </li>
            ))}
          </ul>

          {recipes.every((recipe) => !recipe.published) && <p className="mt-2 text-xs text-muted-foreground">Only on drafts, so visitors don&apos;t see this tag yet.</p>}
        </>
      ) : (
        <p className="text-sm text-muted-foreground">No recipe uses this tag yet. Add it from a recipe&apos;s Details step.</p>
      )}
    </div>
  );
}

export default function TagDetail({ tag, tags, onDeleted }: { tag: TagWithRecipes; tags: TagWithRecipes[]; onDeleted: () => void }) {
  if (tag.locked) {
    return (
      <div className="flex flex-col gap-6">
        <h2 className="flex items-center gap-2 text-xl font-semibold">
          {isDietSlug(tag.slug) && <DietIcon diet={tag.slug} className="size-5" />}
          {tag.label}
        </h2>

        <div className="flex max-w-xl items-start gap-2.5 rounded-xl border border-border bg-foreground/5 px-3.5 py-3">
          <Lock aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <div className="text-sm">
            <p className="font-semibold">{tag.label} is built in.</p>
            <p className="mt-0.5 text-muted-foreground">It can&apos;t be renamed or deleted. {BUILT_IN_NOTE[tag.slug] ?? ""}</p>
          </div>
        </div>

        <TagRecipes tag={tag} />
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col gap-6">
      <h2 className="text-xl font-semibold break-words">{tag.label}</h2>

      <RenameTagField tag={tag} tags={tags} />

      <TagRecipes tag={tag} />

      <div className="mt-auto">
        <DeleteTagSection tag={tag} onDeleted={onDeleted} />
      </div>
    </div>
  );
}
