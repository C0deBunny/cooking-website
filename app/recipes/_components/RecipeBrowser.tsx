"use client";

// import lib
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Search, Tag, X } from "lucide-react";
import { MAX_QUERY_LENGTH } from "@/lib/recipes/schema";
import { isDietSlug } from "@/lib/tags/schema";
import { EMPTY_FILTERS, collectTags, filterRecipes, formatMaxTime, knownTagsOnly, parseFilters, toSearchString } from "./filters";

// import components
import RecipesShell, { ResultBar } from "./RecipesShell";
import RecipeGrid from "./RecipeGrid";
import FiltersMenu from "./FilterControls";
import DietIcon from "@/components/shared/DietIcon";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";

// import types
import type { RecipeFilters } from "@/lib/recipes/schema";
import type { Diet } from "@/lib/tags/schema";
import type { RecipeDifficulty, RecipeListItem } from "@/types/recipes";

/**
 * How long the URL waits after the last change before it is written. Long enough that typing or
 * dragging the slider makes a handful of history writes rather than one per keystroke, short
 * enough that a refresh or a copied link a moment later already has the filters in it.
 */
const URL_WRITE_DELAY_MS = 250;

/**
 * An applied-filter chip. Tagged by filter, so removing one can never fall through to another's
 * field — and keyed by kind as well as value, because a tag's slug can equal a difficulty ("easy").
 */
type FilterChip = { kind: "difficulty"; value: RecipeDifficulty; label: string } | { kind: "max"; label: string } | { kind: "tag"; value: string; label: string; diet: Diet | null };

function chipKey(chip: FilterChip): string {
  return chip.kind === "max" ? "max" : `${chip.kind}:${chip.value}`;
}

/**
 * The one client boundary on /recipes: it owns the search and filter state, keeps it in the URL,
 * and renders the band's controls, the result line, the applied-filter chips and the grid.
 *
 * Filtering runs over the list the server already loaded — no query per change (decision 1 of
 * docs/plans/recipes-search-filter). **It calls `useSearchParams`, so it must stay inside the
 * `Suspense` in `page.tsx`**; see the comment there.
 *
 * ⚠ **This renders on the server too**, on every request, with the real search params — the layout
 * reads cookies, so Next streams this boundary at request time rather than leaving it to the
 * browser. Never read `window`, `localStorage` or anything browser-only during render or in a
 * `useState` initialiser: it would throw there and take /recipes down. Handlers and effects only.
 */
export default function RecipeBrowser({ recipes }: { recipes: RecipeListItem[] }) {
  const searchParams = useSearchParams();
  // Every tag on the loaded recipes: the filter's chips, and the only slugs the state may hold.
  // Each URL read goes through `knownTagsOnly` against it, so a stale `?tag=` never empties the grid.
  const tags = useMemo(() => collectTags(recipes), [recipes]);
  const [filters, setFilters] = useState<RecipeFilters>(() => knownTagsOnly(parseFilters(searchParams), tags));
  // The query string this component last *successfully* wrote — or, before its first write, the one
  // it was loaded with. `null` until the layout effect below has read it; see the sync comment.
  const lastWritten = useRef<string | null>(null);
  const writeTimer = useRef<number | null>(null);
  const searchInput = useRef<HTMLInputElement>(null);

  /**
   * Every change goes through here: the state at once, the URL a moment later.
   *
   * `replaceState`, not `pushState`: one history entry for the page, not one per keystroke, so
   * Back leaves /recipes instead of un-typing a letter. Not `router.replace` either: that asks the
   * server for the page again, for a list the browser already holds (decision 2).
   *
   * **Debounced, and that is not an optimisation.** Browsers cap history writes — Safari throws a
   * `SecurityError` past 100 `replaceState` calls in 10 seconds, Chrome silently drops writes past
   * its own limit — and Next's patched `replaceState` adds a second write of its own per call. One
   * write per keystroke reaches Safari's cap after a few seconds of typing and deleting. A write the
   * browser refuses, or drops, leaves `lastWritten` alone, so the sync below never mistakes it for
   * someone else's navigation; the next change simply tries again.
   */
  function update(next: RecipeFilters) {
    setFilters(next);

    if (writeTimer.current !== null) window.clearTimeout(writeTimer.current);
    const pathname = window.location.pathname;
    writeTimer.current = window.setTimeout(() => {
      writeTimer.current = null;
      // Navigated away before the timer fired: this URL is no longer ours to write.
      if (window.location.pathname !== pathname) return;
      const search = toSearchString(next);
      if (search === lastWritten.current) return;
      try {
        window.history.replaceState(null, "", pathname + search + window.location.hash);
      } catch {
        return;
      }
      // Only a write that actually landed counts — a silently dropped one leaves the old search.
      if (window.location.search === search) lastWritten.current = search;
    }, URL_WRITE_DELAY_MS);
  }

  // A pending write must not outlive the page: hidden by Activity or unmounted, it is dropped.
  useEffect(
    () => () => {
      if (writeTimer.current !== null) window.clearTimeout(writeTimer.current);
      writeTimer.current = null;
    },
    []
  );

  /*
   * ⚠ Follow the URL only when *someone else* changed it.
   *
   * The state is seeded from the URL once and then leads it. Re-deriving `filters` from
   * `searchParams` on every change would eat keystrokes: the URL is written a moment after the
   * state, and Next hands `replaceState` back to `useSearchParams` inside a transition, later still.
   *
   * But the state still has to follow a URL change this component did not make — a nav link to
   * plain /recipes while this page is kept alive by React's Activity, say. So whenever
   * `searchParams` changes, compare the address bar as it is right now (`window.location.search`,
   * not the lagging hook value) with the last string this component wrote. Equal means the change
   * was ours, or nothing changed. Different means someone else moved the URL: it wins, and any
   * pending write of ours is cancelled so it cannot overwrite theirs.
   *
   * Comparing against the last *write* rather than the live state is what keeps this safe when a
   * write is late (debounced) or refused (rate-limited): either way the address bar still equals
   * `lastWritten`, so nothing is reset.
   *
   * A layout effect, so a correction on reveal lands before paint rather than flashing the old
   * filters for a frame. On the very first run it only records the URL the page loaded with.
   *
   * **The tag list can change under an unchanged URL**, and the state must follow that too. On
   * `?tag=soep`, rename or delete Soep in /admin/tags (or unpublish its last recipe) and press Back:
   * Activity reveals this page with the new `tags` but its old `useState`, and the URL is still ours,
   * so the branch below never runs. Left alone, the AND filter would hold a slug no recipe carries —
   * an empty grid with no chip to remove it. So prune on every run; `knownTagsOnly` hands back the
   * same object when nothing is dropped, so this costs no render in the common case.
   */
  useLayoutEffect(() => {
    const current = window.location.search;
    if (lastWritten.current === null || current === lastWritten.current) {
      lastWritten.current = current;
      setFilters((previous) => knownTagsOnly(previous, tags));
      return;
    }
    if (writeTimer.current !== null) window.clearTimeout(writeTimer.current);
    writeTimer.current = null;
    lastWritten.current = current;
    setFilters(knownTagsOnly(parseFilters(new URLSearchParams(current)), tags));
  }, [searchParams, tags]);

  const visible = filterRecipes(recipes, filters);
  const query = filters.q.trim();
  const filterChips: FilterChip[] = [
    ...filters.difficulty.map((value): FilterChip => ({ kind: "difficulty", value, label: value.charAt(0).toUpperCase() + value.slice(1) })),
    ...(filters.max !== null ? [{ kind: "max", label: formatMaxTime(filters.max) } satisfies FilterChip] : []),
    // In chip order (`tags` is sorted), not URL order. Every selected slug is in `tags` — the state
    // only ever holds known ones — so the lookup always finds its label.
    ...tags.filter((tag) => filters.tags.includes(tag.slug)).map((tag): FilterChip => ({ kind: "tag", value: tag.slug, label: tag.label, diet: isDietSlug(tag.slug) ? tag.slug : null })),
  ];
  const hasFilterChips = filterChips.length > 0;

  // A chip's ✕ and "Clear filters" remove the very button that was pressed, which would drop
  // keyboard focus to <body>. The search box is the stable control nearest to them.
  function removeChip(chip: FilterChip) {
    switch (chip.kind) {
      case "max":
        update({ ...filters, max: null });
        break;
      case "difficulty":
        update({ ...filters, difficulty: filters.difficulty.filter((value) => value !== chip.value) });
        break;
      case "tag":
        update({ ...filters, tags: filters.tags.filter((value) => value !== chip.value) });
        break;
      default:
        chip satisfies never;
    }
    searchInput.current?.focus();
  }

  function clearSearch() {
    update({ ...filters, q: "" });
    searchInput.current?.focus();
  }

  // Search is the box's own business; "Clear filters" leaves it alone.
  function clearFilters() {
    update({ ...EMPTY_FILTERS, q: filters.q });
    searchInput.current?.focus();
  }

  const controls = (
    <>
      <InputGroup className="h-11 min-w-0 flex-1 rounded-full bg-card">
        <InputGroupAddon className="pl-3.5">
          <Search />
        </InputGroupAddon>
        <InputGroupInput
          ref={searchInput}
          type="search"
          value={filters.q}
          onChange={(event) => update({ ...filters, q: event.target.value })}
          onKeyDown={(event) => {
            // Some browsers clear a search field on Esc natively and some don't; do it everywhere.
            if (event.key === "Escape" && filters.q !== "") {
              event.preventDefault();
              update({ ...filters, q: "" });
            }
          }}
          maxLength={MAX_QUERY_LENGTH}
          placeholder="Search recipes…"
          aria-label="Search recipes"
          autoComplete="off"
          className="[&::-webkit-search-cancel-button]:appearance-none"
        />
        {filters.q !== "" && (
          <InputGroupAddon align="inline-end" className="pr-2">
            <InputGroupButton size="icon-xs" className="rounded-full" aria-label="Clear search" onClick={clearSearch}>
              <X />
            </InputGroupButton>
          </InputGroupAddon>
        )}
      </InputGroup>
      <FiltersMenu filters={filters} onChange={update} recipes={recipes} tags={tags} />
    </>
  );

  if (recipes.length === 0) {
    return (
      <RecipesShell controls={controls}>
        <p className="text-muted-foreground">No recipes found.</p>
      </RecipesShell>
    );
  }

  return (
    <RecipesShell controls={controls}>
      <ResultBar shown={visible.length} total={recipes.length} q={filters.q}>
        {filterChips.map((chip) => (
          <span key={chipKey(chip)} className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card py-0.5 pr-1 pl-3 text-sm">
            {/* A tag says it is one — "Soep" beside "Easy" could be either — and a diet tag shows its leaf. */}
            {chip.kind === "tag" ? chip.diet ? <DietIcon diet={chip.diet} className="-ml-0.5 size-3.5" /> : <Tag aria-hidden className="-ml-0.5 size-3.5 text-muted-foreground" /> : null}
            {chip.label}
            <button
              type="button"
              onClick={() => removeChip(chip)}
              aria-label={`Remove filter ${chip.label}`}
              className="relative grid size-6 place-items-center rounded-full bg-muted after:absolute after:-inset-2.5 text-muted-foreground transition-colors outline-none hover:bg-foreground/10 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <X className="size-3" />
            </button>
          </span>
        ))}
        {hasFilterChips && (
          <Button variant="link" size="sm" onClick={clearFilters} className="px-1">
            Clear filters
          </Button>
        )}
      </ResultBar>

      {visible.length > 0 ? (
        <RecipeGrid recipes={visible} />
      ) : (
        <Empty className="border border-album-ink/15 bg-paper py-16">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Search />
            </EmptyMedia>
            <EmptyTitle className="text-base">No recipes match</EmptyTitle>
            <EmptyDescription>
              {query && hasFilterChips
                ? `Nothing matches “${query}” with these filters.`
                : query
                  ? `Nothing matches “${query}”. Search looks at titles and descriptions.`
                  : "Nothing fits these filters."}
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent className="flex-row justify-center">
            {query && (
              <Button variant="outline" onClick={clearSearch}>
                Clear search
              </Button>
            )}
            {hasFilterChips && (
              <Button variant="outline" onClick={clearFilters}>
                Clear filters
              </Button>
            )}
          </EmptyContent>
        </Empty>
      )}
    </RecipesShell>
  );
}
