// import lib
import { getCurrentUser } from "@/lib/auth/queries";

// import components
import Link from "next/link";
import Image from "next/image";
import PaperStrip from "@/components/scrapbook/PaperStrip";

// import styles
import { PEN_LINK } from "@/components/scrapbook/penLink";

export default async function Navigators() {
  const user = await getCurrentUser();
  const isLoggedIn = !!user;

  return (
    <div className="flex min-w-0 items-center sm:gap-1">
      {/* shrink-0: in a full phone-width row flexbox squeezed the logo to a sliver. */}
      <Link href="/" className="mr-1.5 flex shrink-0 items-center gap-2 sm:mr-3">
        <Image src="/logo.png" alt="Chique's Swiet Mofo" width={128} height={128} className="h-10 w-auto shrink-0 sm:mr-1" />
        {/* The name as a printed strip, the same cut-out as the hero headline and the /recipes
            title: print for names, pen for notes and links (refinements 01 A). The navbar is
            itself paper, so the strip is a shade off it — whiter in light mode, the dark page in
            dark mode — and its shadow does the rest. Hidden on phones: with the links beside it
            the row would not fit, and the logo's alt still names the link. */}
        <PaperStrip className="hidden -rotate-[1.5deg] bg-album-scrap px-2.5 pt-1 pb-1.5 text-lg leading-none whitespace-nowrap sm:block dark:bg-background">{"Chique's Swiet Mofo"}</PaperStrip>
      </Link>

      <Link href="/" className={PEN_LINK}>
        Home
      </Link>

      <Link href="/recipes" className={PEN_LINK}>
        Recipes
      </Link>

      {isLoggedIn && (
        /* /admin/manage, not /admin — see the note in app/admin/page.tsx. A client-side nav
           to the redirect-only /admin fails in production. */
        <Link href="/admin/manage" className={PEN_LINK}>
          Admin
        </Link>
      )}

      {/* The component gallery. Not behind isLoggedIn — /dev isn't auth-gated, it simply stops
          existing in production, and NODE_ENV is inlined at build time so this whole branch is
          dropped from the production bundle. Hidden on phones: with Admin as well, the row runs
          past a 360px screen, and only a developer ever sees this link. */}
      {process.env.NODE_ENV !== "production" && (
        <Link href="/dev" className={`hidden sm:inline-block ${PEN_LINK}`}>
          Dev
        </Link>
      )}
    </div>
  );
}
