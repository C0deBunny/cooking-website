// import lib
import { useId, useState, useTransition } from "react";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { slugify } from "@/lib/utils";
import { TAG_LABEL_MAX, tagExistsMessage, tagLabelSchema } from "@/lib/tags/schema";

// import actions
import { createTag } from "@/lib/tags/actions";

// import components
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";

// import types
import type { TagWithRecipes } from "@/lib/tags/queries";

/**
 * The create field at the top of the list: a name, nothing else (decision 10 — the slug is derived
 * and never shown). A real `<form>`, so Enter creates; focus stays in the field afterwards, so
 * several tags go in as type, Enter, type, Enter.
 *
 * The label and duplicate checks run here first only to answer instantly. `createTag` repeats both —
 * the schema and the unique constraint on `tags.slug` are the enforcement; this is the courtesy.
 */
export default function CreateTagField({ tags, onCreated }: { tags: TagWithRecipes[]; onCreated: (id: number) => void }) {
  const [label, setLabel] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const errorId = useId();

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isPending) return;

    const parsed = tagLabelSchema.safeParse(label);

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "That isn't a valid tag name.");
      return;
    }

    const existing = tags.find((tag) => tag.slug === slugify(parsed.data));

    if (existing) {
      setError(tagExistsMessage(existing.label, existing.locked));
      return;
    }

    startTransition(async () => {
      const result = await createTag(parsed.data);

      if (result.error || result.id === undefined) {
        setError(result.error ?? "The tag was not created.");
        return;
      }

      setLabel("");
      onCreated(result.id);
      toast.success(`Created “${parsed.data}”. It's ready to pick in the wizard.`);
    });
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="flex gap-2">
        <Input
          value={label}
          onChange={(event) => {
            setLabel(event.target.value);
            setError(null);
          }}
          maxLength={TAG_LABEL_MAX}
          placeholder="New tag…"
          aria-label="New tag name"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          // readOnly, not disabled: a disabled field drops focus, and the next name is typed here.
          readOnly={isPending}
        />
        <Button type="submit" size="icon" disabled={isPending} aria-label="Create tag" className="shrink-0">
          {isPending ? <Spinner /> : <Plus />}
        </Button>
      </div>

      {error && (
        <p id={errorId} role="alert" className="mt-1.5 text-xs text-destructive">
          {error}
        </p>
      )}
    </form>
  );
}
