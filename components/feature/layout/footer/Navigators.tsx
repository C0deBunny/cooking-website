// import lib
import { getCurrentUser } from "@/lib/auth/queries";

// import components
import Link from "next/link";

// import styles
import { PEN_LINK } from "@/components/scrapbook/penLink";

// The footer's links, written in the navbar's pen. The logo and name are not here: the footer's
// rubber stamp is the home link.
export default async function Navigators() {
  const user = await getCurrentUser();
  const isLoggedIn = !!user;

  return (
    <nav aria-label="Footer" className="flex items-center gap-1">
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
    </nav>
  );
}
