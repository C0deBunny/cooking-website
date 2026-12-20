"use client";

// import lib
import { useEffect, useRef, useState } from "react";

// import components
import CreateTagField from "./CreateTagField";
import TagDetail from "./TagDetail";
import TagList, { tagButtonId } from "./TagList";

// import types
import type { TagWithRecipes } from "@/lib/tags/queries";

/**
 * The one client boundary on this page — list + detail (decision 10). Everything under it is
 * client by inheritance, as on /admin/manage.
 *
 * The selection is client state, not a route or a query param: nothing about "which tag is open"
 * is worth a URL, and a `?tag=` here would look like the public filter's address, which this page
 * never shows. It holds an id, never an index or a tag object, so a create, rename or delete that
 * reorders or replaces `tags` (they arrive fresh from the server after every action) can't leave it
 * pointing at the wrong row. An id that is no longer in the list falls back to the first tag.
 */
export default function TagManager({ tags }: { tags: TagWithRecipes[] }) {
  const [selectedId, setSelectedId] = useState<number | null>(tags[0]?.id ?? null);

  // After a delete the selected row (and the dialog's trigger) is gone, so focus would fall to
  // <body>. This puts it on the newly selected row in the list instead, once that has rendered.
  // A ref, not state: it is a request for the next commit, and nothing renders from it.
  const focusAfterRender = useRef<number | null>(null);

  const selected = tags.find((tag) => tag.id === selectedId) ?? tags[0] ?? null;

  useEffect(() => {
    if (focusAfterRender.current === null) return;

    document.getElementById(tagButtonId(focusAfterRender.current))?.focus();
    focusAfterRender.current = null;
  });

  /** The row after the deleted one, else the one before — so a run of deletes walks down the list. */
  function handleDeleted(deletedId: number) {
    const index = tags.findIndex((tag) => tag.id === deletedId);
    const neighbour = tags[index + 1] ?? tags[index - 1] ?? null;

    focusAfterRender.current = neighbour?.id ?? null;
    setSelectedId(neighbour?.id ?? null);
  }

  return (
    <div className="grid overflow-hidden rounded-xl border border-border bg-card md:min-h-[30rem] md:grid-cols-[17rem_minmax(0,1fr)]">
      <div className="flex flex-col gap-2 border-b border-border p-3.5 md:border-r md:border-b-0">
        <CreateTagField tags={tags} onCreated={setSelectedId} />
        <TagList tags={tags} selectedId={selected?.id ?? null} onSelect={setSelectedId} />
      </div>

      <div className="p-6">
        {/* Keyed on the id so the rename field and the delete dialog start fresh for every tag,
            instead of carrying a half-typed name from the last one. */}
        {selected ? (
          <TagDetail key={selected.id} tag={selected} tags={tags} onDeleted={() => handleDeleted(selected.id)} />
        ) : (
          <p className="text-sm text-muted-foreground">No tags yet. Create the first one.</p>
        )}
      </div>
    </div>
  );
}
