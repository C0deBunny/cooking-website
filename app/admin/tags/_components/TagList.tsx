// import lib
import { Lock } from "lucide-react";
import { cn } from "@/lib/utils";
import { isDietSlug } from "@/lib/tags/schema";

// import components
import DietIcon from "@/components/shared/DietIcon";

// import types
import type { TagWithRecipes } from "@/lib/tags/queries";

/**
 * The left pane's two groups: "Built in" (the locked diet tags, each with its leaf and a lock) and
 * "Your tags". The order inside each comes from `getTagsForAdmin()`, which sorts with `compareTags`.
 *
 * Plain buttons with `aria-current`, not a listbox: each row is one action ("show this tag"), and a
 * listbox would owe arrow-key handling for no gain at a few dozen rows. Tab reaches every one.
 *
 * Every row carries an id from `tagButtonId` so the manager can put focus back on the list after a
 * delete takes the selected row away.
 */

export function tagButtonId(id: number) {
  return `tag-option-${id}`;
}

function TagRow({ tag, selected, onSelect }: { tag: TagWithRecipes; selected: boolean; onSelect: (id: number) => void }) {
  const count = tag.recipes.length;

  return (
    <li>
      <button
        type="button"
        id={tagButtonId(tag.id)}
        onClick={() => onSelect(tag.id)}
        aria-current={selected ? "true" : undefined}
        className={cn(
          "flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-sm outline-none hover:bg-foreground/5 focus-visible:ring-3 focus-visible:ring-ring/50",
          selected && "bg-foreground/5 font-semibold shadow-[inset_3px_0_0_var(--primary)]"
        )}
      >
        <span className="flex min-w-0 items-center gap-1.5">
          {isDietSlug(tag.slug) && <DietIcon diet={tag.slug} className="size-3.5" />}
          {/* The sr-only words sit inside the label's span: as siblings in this flex row they were read
              "Vegetarian , built in" — each flex item gets its own space in the accessible name. */}
          <span className="truncate">
            {tag.label}
            {tag.locked && <span className="sr-only">, built in,</span>}
          </span>
          {tag.locked && <Lock aria-hidden="true" className="size-3 shrink-0 text-muted-foreground" />}
        </span>
        <span className="shrink-0 text-xs font-normal text-muted-foreground tabular-nums">
          {count}
          <span className="sr-only">{count === 1 ? " recipe" : " recipes"}</span>
        </span>
      </button>
    </li>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="px-2.5 pt-2.5 pb-1 text-[0.6875rem] font-semibold tracking-wider text-muted-foreground uppercase">{title}</h2>
      {children}
    </div>
  );
}

export default function TagList({ tags, selectedId, onSelect }: { tags: TagWithRecipes[]; selectedId: number | null; onSelect: (id: number) => void }) {
  const builtIn = tags.filter((tag) => tag.locked);
  const own = tags.filter((tag) => !tag.locked);

  return (
    <nav aria-label="Tags" className="flex flex-col gap-1">
      {builtIn.length > 0 && (
        <Group title="Built in">
          <ul className="flex flex-col gap-0.5">
            {builtIn.map((tag) => (
              <TagRow key={tag.id} tag={tag} selected={tag.id === selectedId} onSelect={onSelect} />
            ))}
          </ul>
        </Group>
      )}

      <Group title="Your tags">
        {own.length > 0 ? (
          <ul className="flex flex-col gap-0.5">
            {own.map((tag) => (
              <TagRow key={tag.id} tag={tag} selected={tag.id === selectedId} onSelect={onSelect} />
            ))}
          </ul>
        ) : (
          <p className="px-2.5 py-2 text-sm text-muted-foreground">No tags of your own yet. Type a name above and press Enter.</p>
        )}
      </Group>
    </nav>
  );
}
