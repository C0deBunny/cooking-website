// import lib
import { cn } from "@/lib/utils";
import { publicImageUrl } from "@/lib/supabase/storage";
import { dietOf, isDietSlug } from "@/lib/tags/schema";

// import components
import Image from "next/image";
import DifficultyBadge from "@/components/shared/DifficultyBadge";
import { DietBadge } from "@/components/shared/DietIcon";
import { Separator } from "@/components/ui/separator";

// import types
import type { RecipeView } from "@/types/recipes";

/**
 * The wizard rail's recipe renderer: the article exactly as it looked before the detail-page
 * overhaul, moved here rather than rewritten.
 *
 * ⚠ **This is the old design on purpose, and it is not drifting behind the new one.** The public
 * page, /admin/preview/[slug] and Review & Publish all render the redesigned
 * components/shared/RecipeArticle. The rail on wizard steps 1–3 renders this instead, because the
 * new design is built for a full reading column and the rail is a ~300px scratchpad — squeezed in
 * there its cards would sit white-on-white inside PreviewRail's own `bg-card` wrapper, with borders
 * as the only separation (decisions 1 and 20). Do not "unify" the two by pointing PreviewRail back
 * at the shared component.
 *
 * It was moved rather than reimplemented so that "the rail keeps exactly what it had" is a fact
 * rather than a re-implementation from memory, and it lives under the route because it now has
 * exactly one caller — PreviewRail — and leaving it in shared/ would advertise a reach it no longer
 * has.
 *
 * **The drift that matters is content, not looks.** Two components now render RecipeView, so a
 * field added to a recipe can reach one and not the other, and then the preview quietly lies about
 * what is being saved. That warning lives on RecipeView in types/recipes.ts, where the field gets
 * added — not here, and not in the shared article.
 *
 * Two things came off during the move and neither is a design change. `toRecipeView` stayed with
 * the shared article: the two route pages import it from there, and this file's only caller uses
 * `toPreview` from draft.ts instead, so the split leaves no helper straddling both. The Notes
 * section went with `notes` coming off RecipeView (decision 13) — it was unreachable here anyway,
 * since `toPreview` hardcodes the field this file's caller never fills.
 *
 * Photos are rendered here rather than only in the wizard because the wizard's live preview *is*
 * this component. Leaving them out would mean a preview that omits the photos just uploaded, which
 * is a preview that lies about what is being published (decision 12).
 *
 * Every stored photo is already a square, cropped by the person who uploaded it, so nothing here
 * crops anything: the file *is* the final framing. That is why there is no aspect handling below
 * and no "this photo will be cropped" warning anywhere (decision 13).
 *
 * ⚠ This component may never gain a server-only import. The wizard is a client component, so
 * importing it there compiles this file into the client bundle. `next/headers`, `cookies()` and any
 * Supabase server client are therefore off-limits here — nothing warns, and the failure arrives as
 * a build error pointing at RecipeWizard rather than at the import that caused it. Decision 8
 * exists so that error is findable. The move did not relax this: one caller instead of four, and
 * that caller is still `"use client"`.
 *
 * The whole import list, so an addition is something you can check against this paragraph:
 * `next/image`, `cn`, `publicImageUrl`, two helpers from `lib/tags/schema` (zod and `slugify`, both
 * client-safe), DifficultyBadge, DietBadge, Separator, and types. `publicImageUrl` is
 * the one that could break the rule from outside this file — it is string concatenation over a
 * `NEXT_PUBLIC_*` env var precisely so it needs no client, and `lib/supabase/storage.ts` records in
 * its own header that `getPublicUrl()` off a Supabase client was turned down to keep that file
 * client-free. "Simplifying" it back to that call, or parking a `cookies()`-reading helper beside
 * it in the same file, pulls a server-only dependency in through an import that mentions neither.
 */

/** "1 h 30" reads better than "90 min" past an hour. */
function formatMinutes(minutes: number) {
  if (minutes < 60) return `${minutes} min`;

  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;

  return rest === 0 ? `${hours} h` : `${hours} h ${rest}`;
}

/**
 * Recipes are written with fractions, so they should read back as fractions.
 *
 * `amount` is `numeric`, which is the right storage — it keeps arithmetic and exact decimals —
 * but it means "½ tl" typed into the form is stored as 0.5 and would otherwise render as
 * "0.5 tl". This maps the decimals a cook actually types back to the glyph, so the round trip
 * looks like what was entered. Presentation only; the column does not change.
 *
 * Keyed on the fractional part rounded to two places, so 1/3 (0.3333…) finds ⅓. Anything without
 * a clean glyph prints as the number — 0.4 stays "0.4" rather than being forced into a fraction
 * it is not.
 */
const FRACTION_GLYPHS: Record<string, string> = {
  "0.5": "½",
  "0.25": "¼",
  "0.75": "¾",
  "0.33": "⅓",
  "0.67": "⅔",
};

function formatQuantity(amount: number) {
  const whole = Math.floor(amount);
  const glyph = FRACTION_GLYPHS[String(Number((amount - whole).toFixed(2)))];

  if (!glyph) return String(amount);

  // 1.5 is "1½", but 0.5 is "½" and not "0½".
  return whole > 0 ? `${whole}${glyph}` : glyph;
}

function formatAmount(ingredient: RecipeView["ingredients"][number]) {
  const parts = [ingredient.amount === null ? null : formatQuantity(ingredient.amount), ingredient.unit].filter(Boolean);
  return parts.join(" ");
}

/**
 * The empty states the live preview needs and the two saved-recipe routes must not have.
 *
 * A published recipe with no description simply has no description paragraph; a *draft being
 * typed* has one that isn't written yet, and those are different statements. Rendering the second
 * on a public page would announce a gap to a reader who cannot fill it — so the placeholders are
 * opt-in, and only the wizard opts in (see the `placeholders` prop below).
 */
const PLACEHOLDER_TEXT = "text-sm text-muted-foreground italic";

const PLACEHOLDER_META = [
  { label: "Prep", value: "—" },
  { label: "Cooking", value: "—" },
  { label: "Serves", value: "—" },
];

/**
 * `placeholders` turns the empty article into a skeleton of the page being written rather than a
 * stack of bare headings — the state the rail is in for most of a session, since the draft starts
 * empty by definition and every section is about to be filled in.
 *
 * It is kept as a prop rather than hardcoded even though the one remaining caller always passes it:
 * the branches below read as "what stands in for what is missing" against a filled article, and
 * inlining `true` everywhere would delete that contrast from the file.
 *
 * The 3xl reading column is always centred. There used to be an `align` prop that could pin it
 * left, for the wizard's Review panel alone: a narrower column centred inside the wider panel
 * floated away from the completeness checklist above it. That checklist is gone, and with it the
 * prop's only caller — so the prop went too rather than lingering as a setting nothing sets.
 */
export default function RecipeArticleCompact({ recipe, placeholders = false }: { recipe: RecipeView; placeholders?: boolean }) {
  const column = "w-full max-w-3xl mx-auto";

  // Computed here rather than stored: a generated total column would have had to decide whether
  // a recipe with no times recorded means 0 or unknown. See decision 9.
  const total = (recipe.prep_minutes ?? 0) + (recipe.cook_minutes ?? 0);

  const title = recipe.title.trim();

  // `.filter(Boolean)` does not narrow away null in TypeScript, so the predicate is explicit.
  const filled = [
    recipe.prep_minutes === null ? null : { label: "Prep", value: formatMinutes(recipe.prep_minutes) },
    recipe.cook_minutes === null ? null : { label: "Cooking", value: formatMinutes(recipe.cook_minutes) },
    total > 0 && recipe.prep_minutes !== null && recipe.cook_minutes !== null ? { label: "Total", value: formatMinutes(total) } : null,
    recipe.servings === null ? null : { label: "Serves", value: String(recipe.servings) },
  ].filter((entry): entry is { label: string; value: string } => entry !== null);

  // All or nothing: the dashes are a shape for the row, so they appear only while the whole row is
  // absent. Once one time is typed the row is real and the untyped ones stay off, exactly as on a
  // saved recipe that records prep but not cooking.
  const meta = filled.length > 0 ? filled : placeholders ? PLACEHOLDER_META : [];

  // The header renders on one of two surfaces and the same two values have to be legible on both.
  // Over a cover the text sits on the scrim in `text-white`, where `text-muted-foreground` is a
  // dark grey on a dark photo — so "quieter than the real thing" is dimmed white there and the
  // muted token here. Nothing below the header has a second surface, so it keeps PLACEHOLDER_TEXT.
  const onCover = recipe.cover !== null;
  const bodyText = onCover ? "text-white/80" : "text-muted-foreground";
  const mutedText = onCover ? "text-white/70" : "text-muted-foreground";

  // The same split as the shared article: the diet once, as its badge, and every other tag as a
  // chip. Plain text here, never links — this rail sits inside the wizard, and a link would walk the
  // owner out of an unsaved draft. The chips follow the surface, like the text below.
  const diet = dietOf(recipe.tags);
  const otherTags = recipe.tags.filter((tag) => !isDietSlug(tag.slug));

  const badges = (
    <div className="flex flex-wrap items-center gap-2 mb-4">
      <DifficultyBadge difficulty={recipe.difficulty} />
      {diet ? <DietBadge diet={diet} /> : null}
      {otherTags.length > 0 ? (
        <ul aria-label="Tags" className="flex flex-wrap items-center gap-1.5">
          {otherTags.map((tag) => (
            <li
              key={tag.slug}
              className={cn("inline-flex h-5 items-center rounded-full border px-2 text-xs font-medium", onCover ? "border-white/40 text-white/90" : "border-border text-muted-foreground")}
            >
              {tag.label}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );

  const heading = <h1 className={cn("text-4xl font-bold mb-4", placeholders && !title && cn("font-semibold italic", mutedText))}>{placeholders && !title ? "Untitled recipe" : recipe.title}</h1>;

  const description = recipe.description ? (
    <p className={cn("text-lg", bodyText)}>{recipe.description}</p>
  ) : placeholders ? (
    <p className={cn("text-sm italic", mutedText)}>No description yet.</p>
  ) : null;

  const metaRow =
    meta.length > 0 ? (
      <dl className="flex flex-wrap gap-x-8 gap-y-2 mt-8">
        {meta.map((entry) => (
          <div key={entry.label}>
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">{entry.label}</dt>
            <dd className="text-base font-medium">{entry.value}</dd>
          </div>
        ))}
      </dl>
    ) : null;

  /**
   * Three headers, and the fork is the `placeholders` line that already exists.
   *
   * With a cover: an overlaid square at *column* width, not full-bleed. A square that wide is that
   * tall, so a viewport-wide version would put everything else permanently below the fold — and
   * the obvious bound, `max-h` plus `object-cover`, would re-crop the square the user just framed
   * and hand back the warning decision 13 deleted. Column-bleed needs no new layout rule, since
   * the article is `max-w-3xl` throughout, and is identical at every width, so the preview rail
   * and the page agree with no breakpoint (decision 20).
   *
   * Without a cover, the fork: the wizard reserves the square as an empty dashed frame, a saved
   * recipe falls back to today's tinted band. That is what `placeholders` is for — a draft being
   * typed has a cover that is not chosen yet, a published recipe with no cover simply has none,
   * and showing visitors an empty dashed box announces a gap they cannot fill.
   *
   * **Reserving it is also what keeps `PreviewRail` correct.** The cover field lives on Details,
   * but an upload still in flight when Next is pressed lands while the user is on Ingredients —
   * and that component's scroll effect depends only on `[step]`. A square appearing where nothing
   * was would move the article underneath a scroll position computed without it. Reserving the
   * space makes that unreachable rather than handled; remove it and `recipe.cover` has to join
   * that effect's dependency array (decision 21).
   */
  return (
    <article className="w-full text-foreground">
      {recipe.cover ? (
        <header className="bg-foreground/5 w-full">
          <div className={cn(column, "relative aspect-square overflow-hidden")}>
            <Image src={publicImageUrl(recipe.cover)} alt="" fill sizes="(max-width: 768px) 100vw, 768px" priority className="object-cover" />

            {/* A scrim rather than a solid bar: the text sits on the photo, so it needs contrast
                that survives whatever is underneath it. */}
            <div className="absolute inset-0 bg-linear-to-t from-black/80 via-black/25 to-transparent" />

            {/* alt="" on the image above, deliberately. The title is overlaid on this photo, so
                the accessible name is already adjacent and a description would be a duplicate. */}
            <div className="absolute inset-x-0 bottom-0 px-6 py-8 text-white">
              {badges}

              {/* The same two elements the cover-less branch renders, placeholders and all: a
                  cover can be attached before the title is typed, which is the natural order of
                  work (decision 26), and rendering `recipe.title` raw here put an empty <h1> over
                  the photo instead of "Untitled recipe". Their colours follow the surface. */}
              {heading}
              {description}

              {meta.length > 0 ? (
                <dl className="flex flex-wrap gap-x-8 gap-y-2 mt-8">
                  {meta.map((entry) => (
                    <div key={entry.label}>
                      <dt className="text-xs uppercase tracking-wide text-white/70">{entry.label}</dt>
                      <dd className="text-base font-medium">{entry.value}</dd>
                    </div>
                  ))}
                </dl>
              ) : null}
            </div>
          </div>
        </header>
      ) : (
        <header className="bg-foreground/5 w-full">
          {/* One element, two shapes. Under `placeholders` the square is reserved as an empty
              dashed frame with the text sitting at its foot — no scrim, ordinary foreground text,
              because there is no photo to sit on. Off it, this is exactly the band the article had
              before covers existed. */}
          <div className={cn(column, "px-6 py-8", placeholders && "flex aspect-square flex-col justify-end border-2 border-dashed border-border")}>
            {badges}

            {heading}
            {description}
            {metaRow}
          </div>
        </header>
      )}

      <div className={cn(column, "px-6 py-12")}>
        <section aria-labelledby="ingredients-heading">
          <h2 id="ingredients-heading" className="text-2xl font-semibold mb-6">
            Ingredients
          </h2>

          {/* Keyed by index, and step numbers below are index + 1. Both are correct only because
              the article is a static render of an already-ordered list: getRecipeBySlug and
              getDraftBySlug order the children in the query, and the wizard's draft is ordered by
              the array the user arranged. A caller that skips that ordering renumbers the method
              silently. See decision 7. */}
          {recipe.ingredients.length === 0 && placeholders ? (
            <p className={PLACEHOLDER_TEXT}>No ingredients yet.</p>
          ) : (
            <ul className="space-y-2">
              {recipe.ingredients.map((ingredient, index) => {
                const amount = formatAmount(ingredient);

                return (
                  <li key={index} className="flex gap-4 border-b border-border pb-2 last:border-b-0">
                    {amount ? <span className="shrink-0 font-medium tabular-nums">{amount}</span> : null}
                    <span className={amount ? "text-muted-foreground" : undefined}>{ingredient.name}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <Separator className="my-12" />

        <section aria-labelledby="steps-heading">
          <h2 id="steps-heading" className="text-2xl font-semibold mb-6">
            Method
          </h2>

          {recipe.steps.length === 0 && placeholders ? (
            <p className={PLACEHOLDER_TEXT}>No steps yet.</p>
          ) : (
            <ol className="space-y-8">
              {recipe.steps.map((step, index) => (
                <li key={index} className="flex gap-4">
                  <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-full bg-foreground/5 text-sm font-semibold tabular-nums">
                    {index + 1}
                  </span>

                  <div className="space-y-2 pt-1">
                    {/* Reachable only in the wizard: a photo can be attached before the
                        instruction is typed, and `toPreview()` keeps such a step so the preview
                        shows the photo that is genuinely about to be saved (decision 26). */}
                    {step.instruction ? <p>{step.instruction}</p> : placeholders ? <p className={PLACEHOLDER_TEXT}>No instruction yet.</p> : null}

                    {step.note ? <p className="text-sm text-muted-foreground italic">{step.note}</p> : null}

                    {/* ~300px, indented to the text column, not full column width. The deciding
                        number is page height: at six steps, a 768px square per step runs to about
                        nine screens and the method stops reading as a sequence — one step per
                        screen. 300px is large enough to read as a photograph and small enough that
                        two or three steps share a screen (decision 22).

                        alt="" because this sits directly beneath the instruction that describes
                        it, so the accessible name is already adjacent. */}
                    {step.image_path ? (
                      <Image src={publicImageUrl(step.image_path)} alt="" width={300} height={300} sizes="300px" className="mt-4 aspect-square w-full max-w-75 rounded-xl object-cover" />
                    ) : null}
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </article>
  );
}
