"use client";

// import lib
import { useLayoutEffect, useRef } from "react";

/**
 * Takes the kraft album page off <body> while the layout that renders it is on screen, so /dev
 * stays on the plain tokens. (/admin used it too until it moved onto the kraft.) The CSS half is
 * `body:has([data-plain-page])` in app/globals.css.
 *
 * Why it is a client component and not a bare attribute: with cacheComponents, Next keeps the route
 * you navigated away from mounted inside a hidden React `<Activity>`, so Back is instant. Hidden
 * means `display: none` and nothing more — the /dev layout and its marker stay in the DOM, and
 * `:has()` matches them all the same, so every public page you visited after /dev lost its kraft.
 * Activity does run effect cleanups when it hides a subtree and re-runs the effects when it shows
 * it again, so the attribute is switched off and on there. A layout effect, not a plain one, so it
 * changes before the frame is painted rather than one frame late.
 *
 * The attribute is also in the server HTML, so a hard load of /dev is plain from the first paint
 * rather than flashing kraft until hydration. `hidden` keeps the span out of layout: <main> is a
 * one-row grid, and a visible extra child would become a second grid item.
 */
export default function PlainPage() {
  const ref = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const marker = ref.current;
    if (!marker) return;
    marker.setAttribute("data-plain-page", "");
    return () => marker.removeAttribute("data-plain-page");
  }, []);

  return <span ref={ref} hidden data-plain-page />;
}
