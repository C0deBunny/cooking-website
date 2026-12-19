// import types
import type { ReactNode } from "react";

/**
 * Size for a header's top-right button — New recipe, Start over, Discard changes. Pass it as
 * `className` on a default-size `<Button>`; `cn()` lets it win over the size's own classes. It's a
 * class string rather than a new `size` in components/ui/button.tsx because that file is shadcn's
 * and gets regenerated. `rounded-full` because the base `rounded-lg` (16px) stops being a pill
 * once the button is taller than 32px.
 */
export const HEADER_ACTION_CLASS = "h-10 gap-2 rounded-full px-4 font-semibold";

/**
 * The top of every admin page: title, one line of description, and the page's main action on the
 * right. No tinted band (refinements 06 B). It sits straight on the album's kraft, like the
 * public pages' text, at the top of the content column that app/admin/layout.tsx frames: the page
 * adds no padding of its own, so the title starts where the table or wizard below it does, and its
 * top lines up with the rail card's.
 *
 * The action is centred on the title and description together, not on the title line: at
 * HEADER_ACTION_CLASS's 40px it is taller than the 32px title, and top-aligned it looked hung
 * from the top edge.
 *
 * The recipe wizard draws its own header (it changes with edit mode) but follows the same sizes.
 */
export default function AdminPageHeader({ title, description, actions }: { title: ReactNode; description?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-2xl leading-8 font-bold tracking-tight">{title}</h1>
        {description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {actions}
    </header>
  );
}
