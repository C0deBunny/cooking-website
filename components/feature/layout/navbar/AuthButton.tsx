"use client";

// import lib
import Link from "next/link";
import { User } from "lucide-react";

// import actions
import { signOut } from "@/lib/auth/actions";

// import components
import { Button } from "@/components/ui/button";

type AuthButtonProps = {
  isLoggedIn?: boolean;
};

export default function AuthButton({ isLoggedIn = false }: AuthButtonProps) {
  // The two states are separate elements on purpose, not one control with a branching handler.
  // Logged out this thing navigates, so it has to be a real anchor — that is what gives it
  // middle-click, ctrl-click, open-in-new-tab and the correct link role. Logged in it performs an
  // action, so it stays a button. Collapsing them back into one <Button onClick> costs all of the
  // above and reintroduces the internal `window.location.href` that @next/next warns about.
  if (!isLoggedIn) {
    return (
      <Button asChild variant="ghost" size="icon" className="hover:bg-accent">
        <Link href="/login" aria-label="Log in">
          <User className="h-4 w-4" />
        </Link>
      </Button>
    );
  }

  async function handleSignOut() {
    await signOut();
  }

  // Raw palette colors, deliberately — not a missed token swap. Signed-in green and sign-out red
  // are a traffic-light metaphor with no semantic token behind it: there is no --success, and
  // --destructive means "this button destroys data", which signing out does not. Leaving them raw
  // keeps the theme honest rather than inventing a token for one icon. Revisit only if a real
  // --success pair lands for other reasons; don't add one just for this.
  return (
    <Button variant="ghost" size="icon" aria-label="Sign out" onClick={handleSignOut} className="hover:bg-accent text-green-600 hover:text-red-600">
      <User className="h-4 w-4" />
    </Button>
  );
}
