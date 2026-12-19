// import types
import type { ReactNode } from "react";

/**
 * The top of every admin page: title, one line of description, and the page's main action on the
 * right. No tinted band (refinements 06 B): the alignment is the design. Three things line up, and
 * all three are numbers kept in step by hand:
 *
 * - **Top:** pages start their content at `pt-6`, and the rail's "Admin" row in AdminSidebar sits
 *   at the same `pt-6`. Both rows are `h-8`/`leading-8` tall, so the title and "Admin" share a line.
 * - **Left:** the header and the table or wizard below it sit in the same `max-w-7xl px-6`
 *   container, so the title starts where the content does.
 * - **Logo:** under /admin the navbar's row goes full-width with the rail's `px-3`
 *   (`body:has([data-plain-page])` in app/globals.css), so the logo sits over the rail's icons.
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
