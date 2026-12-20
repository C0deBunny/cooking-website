"use client";

// import lib
import { useEffect, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, XIcon } from "lucide-react";
import { Combobox as ComboboxPrimitive } from "@base-ui/react";
import { compareTags, isDietSlug } from "@/lib/tags/schema";
import { heldTagId, withDietRule } from "./draft";

// import components
import Link from "next/link";
import DietIcon from "@/components/shared/DietIcon";
import { Combobox, ComboboxChip, ComboboxChips, ComboboxChipsInput, ComboboxContent, ComboboxEmpty, ComboboxItem, ComboboxList, useComboboxAnchor } from "@/components/ui/combobox";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

// import types
import type { Tag } from "@/types/recipes";

/**
 * The tag field on Details: a combobox with chips (docs/plans/recipe-tags, decision 14). Type to
 * filter, Enter or click to add, ✕ or Backspace to remove.
 *
 * **Only existing tags** (decision 4). There is no "Create …" row: the master list on Manage tags is
 * the one place a tag is born. The link to it opens a new tab, on create and on edit alike — an edit
 * is never autosaved, so leaving the page would put the unsaved changes behind the leave prompt.
 * When the owner comes back to this tab after following it, the route is refreshed so a tag just
 * created there is pickable without a reload. `router.refresh()` keeps client state, so the draft
 * is untouched; the edit route remounts only if the recipe itself was saved meanwhile, which is
 * its `key={updated_at}` doing its job.
 *
 * **Optional, and not part of any ✓.** `tag_ids` is in `detailsSchema`, but an empty list parses.
 * No keystroke sanitiser either: the field yields only ids it was handed by `tags`, so the state the
 * schema rejects is unreachable — the carve-out `ImageField` has (CLAUDE.md, the recipe wizard).
 *
 * **Vegan holds Vegetarian** (decision 12). Every change goes through `withDietRule()`, and while
 * Vegan is picked the Vegetarian chip has no ✕, says "with Vegan", and its option is disabled.
 * Backspace removes the *last* chip, and the chips are in `compareTags` order — Vegetarian, Vegan,
 * then the rest — so it reaches Vegan before Vegetarian; were it ever to take Vegetarian first, the
 * rule would put it straight back.
 *
 * No `<form>` here or anywhere on steps 1–3: Base UI's Enter only ever submits an enclosing form,
 * and there is none to submit.
 */

const INPUT_ID = "tags";

export default function TagPicker({ value, tags, onChange }: { value: number[]; tags: Tag[]; onChange: (ids: number[]) => void }) {
  const anchor = useComboboxAnchor();
  const router = useRouter();

  // `getTags()` already sorts this way; sorted again so the chip order the Backspace note above
  // relies on cannot depend on a query.
  const ordered = useMemo(() => [...tags].sort(compareTags), [tags]);

  // Chips are rendered in this order and Base UI removes a chip by its index in `value`, so the two
  // must be the same array. Ids no longer in the list simply have no chip.
  const selected = useMemo(() => ordered.filter((tag) => value.includes(tag.id)), [ordered, value]);
  const held = heldTagId(value, tags);

  // Set when "Manage tags" is followed; the next time this tab is shown, refresh once.
  const managing = useRef(false);

  useEffect(() => {
    function refreshAfterManaging() {
      if (document.visibilityState !== "visible" || !managing.current) return;

      managing.current = false;
      router.refresh();
    }

    document.addEventListener("visibilitychange", refreshAfterManaging);
    return () => document.removeEventListener("visibilitychange", refreshAfterManaging);
  }, [router]);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor={INPUT_ID}>Tags</Label>
        <Link
          href="/admin/tags"
          target="_blank"
          onClick={() => (managing.current = true)}
          // A middle-click opens the tab too, and fires auxclick rather than click.
          onAuxClick={() => (managing.current = true)}
          // The -my/py pair makes a 28px-tall tap target out of a 16px line without moving anything.
          className="-my-1.5 inline-flex items-center gap-1 py-1.5 text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          Manage tags
          <ArrowUpRight className="size-3.5" />
          <span className="sr-only">(opens in a new tab)</span>
        </Link>
      </div>

      <Combobox
        multiple
        autoHighlight
        items={ordered}
        value={selected}
        onValueChange={(next) =>
          onChange(
            withDietRule(
              next.map((tag) => tag.id),
              tags
            )
          )
        }
        itemToStringLabel={(tag) => tag.label}
        isItemEqualToValue={(item, current) => item.id === current.id}
      >
        <ComboboxChips ref={anchor} className="min-h-9 w-full">
          {selected.map((tag) => (
            // The ✕ is rendered here rather than by `ComboboxChip` (showRemove={false}): the generated
            // component gives it no accessible name, so a screen reader heard a bare "button" per chip.
            // Same element, classes and data-slot as the generated one, plus the label.
            <ComboboxChip key={tag.id} showRemove={false}>
              <TagName tag={tag} />
              {tag.id === held ? (
                <span className="pr-1 font-normal text-muted-foreground">with Vegan</span>
              ) : (
                <ComboboxPrimitive.ChipRemove
                  render={<Button variant="ghost" size="icon-xs" />}
                  aria-label={`Remove ${tag.label}`}
                  className="-ml-1 opacity-50 hover:opacity-100"
                  data-slot="combobox-chip-remove"
                >
                  <XIcon className="pointer-events-none" />
                </ComboboxPrimitive.ChipRemove>
              )}
            </ComboboxChip>
          ))}
          {/* -my-1 py-1: the input grows into the chips box's own padding, so a tap on the box's
              top or bottom edge still lands in it, and the box stays the height it was. Font size
              is not set here — the touch-only 16px rule in globals.css covers it (docs/plans/mobile-friendly, decision 9). */}
          <ComboboxChipsInput id={INPUT_ID} placeholder={selected.length ? "" : "Add tags…"} className="-my-1 py-1" />
        </ComboboxChips>

        <ComboboxContent anchor={anchor}>
          <ComboboxEmpty>No tag by that name.</ComboboxEmpty>
          <ComboboxList>
            {(tag: Tag) => (
              <ComboboxItem key={tag.id} value={tag} disabled={tag.id === held}>
                <TagName tag={tag} />
                {tag.id === held ? <span className="text-xs text-muted-foreground">with Vegan</span> : null}
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    </div>
  );
}

/** The label, after its leaf or sprout when it is one of the two diet tags. */
function TagName({ tag }: { tag: Tag }) {
  return (
    <>
      {isDietSlug(tag.slug) ? <DietIcon diet={tag.slug} className="size-3.5" /> : null}
      {tag.label}
    </>
  );
}
