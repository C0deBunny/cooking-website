# Progress: Mobile-friendly site

<!-- Living log. Append newest entries at the top:
     ## YYYY-MM-DD
     - Did: <what changed> (<sha>)
     - Verified: <how>
     - Next: <what remains> / Blocked: <on what>
-->

## 2026-12-23 — status, checked during the docs audit

- **Status: shipped.** Committed as `a908486` and merged to `develop` and `main` on 2026-12-20.
- **The cropper is done.** Dragging by finger was broken, was fixed in `b4384b5`, and the owner
  confirmed it on a real phone. [Known issue 6](../../known-issues.md) is closed.
- **Decision 11 is overtaken.** The project moved to the `cn` package in `2caf89c`
  ([known issue 10](../../known-issues.md)), so `shadcn add` output no longer needs a hand edit.
- **No record of being checked:** the rest of the real-device pass below (safe areas,
  zoom-on-focus) and the look at dark mode and landscape.

## 2026-12-20

- Did: built the whole plan on `feat/mobile-friendly` (not yet committed). Four parallel agents
  built the admin drawer, the recipe table, the wizard and the public pages; then two follow-ups:
  the loading skeletons' stat bar (now 2×2 via the exported `QUAD_HAIRLINES`) and closing the drawer
  when the viewport grows past `md`. Settled the open questions as decisions 8–10. Kept
  `dropdown-menu.tsx` on `@/lib/utils` instead of the `cn` package (decision 11, known issue 10).
  Updated `CLAUDE.md` (the CSS-breakpoint rule and the touch 16px trap), known issue 6 (partly
  resolved) and `rendering-and-caching.md`.
- Verified:
  - lint, typecheck, `format:check` and `npm run build` all pass.
  - Re-ran the audit at 360/390/768 over every public route, every admin route and each wizard step
    in create and edit: sideways overflow is 0 everywhere (was 20–101px on every admin page), and
    no tap target is under 24px.
  - In the browser:
    - the pill is off the first screen, appears with Ingredients and rests clear of the last step
      (360, 390, 1280);
    - the drawer closes on tap-through, Back/Forward, Escape (focus returns to ☰) and an iPad-mini
      rotation past `md`;
    - the ⋯ menu doesn't toggle its row, and Delete → Cancel leaves `body` clickable with focus on ⋯;
    - with touch emulated at 768, every field is 16px, and with a mouse 14px;
    - desktop admin is unchanged at 1280.
  - Three review agents (invariants, correctness, UX) found no defects in the code. Their doc gaps
    are fixed.
- Next: a real iPhone/Android pass (safe areas on the pill and the Filters sheet, zoom-on-focus,
  `CropDialog` by finger), plus a glance at dark mode and landscape. Not done here:
  - Publish/Unpublish from the ⋯ menu was not clicked, because it would change the live site; it
    calls the same handler as the desktop button.
  - At 768px the recipe table still scrolls inside its card (the tablet layout was kept as is).
  - On phones the ingredient/step ↑ ↓ ✕ are 28px and adjacent (they pass the 24px minimum; a
    `pointer-coarse` size bump in `RowControls` would be the fix).
  - Sort-by-Updated has no header on phones (it's the default sort, but can't be re-chosen
    after sorting by Title).
