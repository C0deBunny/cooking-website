// import types
import type { ReactNode } from "react";

/**
 * The top of every admin page: title, one line of description, and the page's main action on the
 * right. No tinted band (refinements 06 B). It sits straight on the album's kraft, like the
 * public pages' text, at the top of the content column that app/admin/layout.tsx frames: the page
 * adds no padding of its own, so the title starts where the table or wizard below it does, and its
 * top lines up with the rail card's.
 *
 * The recipe wizard draws its own header (it changes with edit mode) but follows the same sizes.
 */
export default function AdminPageHeader({ title, description, actions }: { title: ReactNode; description?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-2xl leading-8 font-bold tracking-tight">{title}</h1>
        {description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {actions}
    </header>
  );
}
