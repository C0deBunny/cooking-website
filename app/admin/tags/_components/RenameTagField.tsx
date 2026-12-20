// import lib
import { useId, useState, useTransition } from "react";
import { toast } from "sonner";
import { slugify } from "@/lib/utils";
import { TAG_LABEL_MAX, tagExistsMessage, tagLabelSchema } from "@/lib/tags/schema";

// import actions
import { renameTag } from "@/lib/tags/actions";

// import components
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";

// import types
import type { TagWithRecipes } from "@/lib/tags/queries";

/**
 * The rename field for one of the owner's tags. Rendered keyed on the tag's id by `TagDetail`, so
 * selecting another tag starts it fresh instead of carrying a half-typed name across.
 *
 * Save is enabled only when the name differs from the saved one — case included, since "soep" →
 * "Soep" is a real rename (same slug, new label) and the action allows it. The duplicate check
 * excludes the tag itself for the same reason.
 */
export default function RenameTagField({ tag, tags }: { tag: TagWithRecipes; tags: TagWithRecipes[] }) {
  const [label, setLabel] = useState(tag.label);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const inputId = useId();
  const errorId = useId();

  const changed = label.trim() !== tag.label;

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isPending || !changed) return;

    const parsed = tagLabelSchema.safeParse(label);

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "That isn't a valid tag name.");
      return;
    }

    const existing = tags.find((other) => other.id !== tag.id && other.slug === slugify(parsed.data));

    if (existing) {
      setError(tagExistsMessage(existing.label, existing.locked));
      return;
    }

    startTransition(async () => {
      const result = await renameTag(tag.id, parsed.data);

      if (result.error) {
        setError(result.error);
        return;
      }

      setLabel(parsed.data);
      toast.success(`Renamed to “${parsed.data}”.`);
    });
  }

  function handleCancel() {
    setLabel(tag.label);
    setError(null);
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="max-w-md space-y-2">
      <Label htmlFor={inputId}>Name</Label>

      <div className="flex items-start gap-2">
        <Input
          id={inputId}
          value={label}
          onChange={(event) => {
            setLabel(event.target.value);
            setError(null);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape" && changed) {
              event.preventDefault();
              handleCancel();
            }
          }}
          maxLength={TAG_LABEL_MAX}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          readOnly={isPending}
        />

        {changed && (
          <Button type="button" variant="ghost" onClick={handleCancel} disabled={isPending}>
            Cancel
          </Button>
        )}

        <Button type="submit" disabled={!changed || isPending}>
          {isPending && <Spinner />}
          Save
        </Button>
      </div>

      {error && (
        <p id={errorId} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </form>
  );
}
