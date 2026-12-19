// import components
import Loginform from "@/components/feature/login/loginForm";
import PaperStrip from "@/components/scrapbook/PaperStrip";
import { Suspense } from "react";

// The form on a card of paper laid on the album page, its title a printed strip stuck across the
// card's top edge — the same cut-out as the /recipes title (refinements 05 A). The card is not
// rotated: a tilted form puts the caret and the focus rings at an angle for no gain. Only the
// strip is, and it holds no input. Its shadow is the album's warm one.
//
// The strip is a shade off the card (bg-album-scrap, or the dark page in dark mode) so the half
// that lies on the card still reads as a separate piece.
export default function LoginPage() {
  return (
    <section className="mx-auto w-full max-w-md px-6 pt-16 pb-14">
      <div className="relative bg-paper px-8 pt-12 pb-8 shadow-[0_12px_20px_-8px_var(--album-shadow),0_1px_2px_var(--album-shadow-soft)]">
        <h1 className="absolute -top-5 left-6 text-2xl">
          <PaperStrip className="-rotate-2 bg-album-scrap dark:bg-background">Admin login</PaperStrip>
        </h1>

        <Suspense fallback={<p>Loading...</p>}>
          <Loginform />
        </Suspense>
      </div>
    </section>
  );
}
