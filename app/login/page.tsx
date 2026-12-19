// import components
import Loginform from "@/components/feature/login/loginForm";
import Washi from "@/components/scrapbook/Washi";
import { Suspense } from "react";

// The form on a card of paper taped onto the album page. The card is not rotated: a tilted form
// puts the caret and the focus rings at an angle for no gain. Its shadow is the album's warm one.
export default function LoginPage() {
  return (
    <section className="mx-auto w-full max-w-md px-6 py-14">
      <div className="relative bg-paper px-8 pt-9 pb-8 shadow-[0_12px_20px_-8px_var(--album-shadow),0_1px_2px_var(--album-shadow-soft)]">
        <Washi pattern="mint" className="-top-3 left-1/2 -translate-x-1/2 -rotate-2" />

        <h1 className="mb-6 font-hand text-3xl font-bold text-paper-ink">Admin Login</h1>

        <Suspense fallback={<p>Loading...</p>}>
          <Loginform />
        </Suspense>
      </div>
    </section>
  );
}
