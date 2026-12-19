// import Components
import Socials from "./Socials";
import Navigators from "./Navigators";
import { Suspense } from "react";
import CopyRights from "./CopyRights";
import { PenSquiggle } from "@/components/scrapbook/PenMarks";

// No band of its own: the album page runs on under the footer, and a pen squiggle drawn on the page
// divides it from the content above where a border-t used to. The spacing sits inside the footer,
// below the squiggle — as margin above it, it would draw the divider far below the content it
// separates and leave bare page under the footer.
export default function Footer() {
  return (
    <footer>
      <div className="mx-auto max-w-7xl px-6 pt-6 pb-10 text-sm text-muted-foreground">
        <PenSquiggle className="mx-auto mb-8 w-48 text-album-ink/40" />

        <div className="flex flex-col items-center gap-4">
          <Suspense fallback={<div className="h-4 w-32 rounded bg-album-ink/10" />}>
            <Navigators />
          </Suspense>

          <Socials />

          <Suspense fallback={<div className="h-4 w-32 rounded bg-album-ink/10" />}>
            <CopyRights />
          </Suspense>
        </div>
      </div>
    </footer>
  );
}
