// import lib
import { getCurrentUser } from "@/lib/auth/queries";

// import components
import Link from "next/link";
import Image from "next/image";
import Washi from "@/components/scrapbook/Washi";

/**
 * A nav link written in pen; on hover or keyboard focus it gets circled, the wobbly ring of a
 * ballpoint drawn round a word. The border is always there and only changes colour, so the circle
 * appearing never shifts the row. It doubles as the focus indicator, hence `outline-none`.
 */
const PEN_LINK =
  "rounded-[255px_15px_225px_15px/15px_225px_15px_255px] border-2 border-transparent px-1.5 py-0.5 font-hand text-[15px] leading-6 text-paper-ink outline-none transition-colors hover:border-paper-ink focus-visible:border-paper-ink sm:px-2.5 sm:text-base";

export default async function Navigators() {
  const user = await getCurrentUser();
  const isLoggedIn = !!user;

  return (
    <div className="flex min-w-0 items-center sm:gap-1">
      {/* shrink-0: in a full phone-width row flexbox squeezed the logo to a sliver. */}
      <Link href="/" className="mr-1.5 flex shrink-0 items-center gap-2 sm:mr-3">
        <Image src="/logo.png" alt="Chique's Swiet Mofo" width={128} height={128} className="h-10 w-auto shrink-0 sm:mr-1" />
        {/* The name handwritten over a strip of pink washi tape. Hidden on phones: with the links
            beside it the row would not fit, and the logo's alt still names the link. The tape is
            dimmed in dark mode: the pen is light there, and on full-strength pink it washed out. */}
        <span className="relative isolate hidden px-1.5 font-hand text-xl leading-none font-bold whitespace-nowrap text-paper-ink sm:inline-block">
          <Washi pattern="pink" className="-inset-x-1.5 top-1/2 -z-10 h-5.5 w-auto -translate-y-1/3 -rotate-2 dark:opacity-40" />
          {"Chique's Swiet Mofo"}
        </span>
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
