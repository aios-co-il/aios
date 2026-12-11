import { Check, Pencil, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface SlugFieldProps {
  token: string;
  /** The draft while this share's slug is being edited, else null. */
  draft: string | null;
  isSaving: boolean;
  onDraftChange: (value: string) => void;
  onStartEditing: () => void;
  onSave: () => void;
  onCancel: () => void;
}

/** A share's slug, or its editor (Enter saves, Escape cancels). */
export function SlugField({
  token,
  draft,
  isSaving,
  onDraftChange,
  onStartEditing,
  onSave,
  onCancel,
}: SlugFieldProps) {
  if (draft === null) {
    return (
      <div className="flex items-center gap-2">
        <code
          className="flex-1 px-2 py-1.5 bg-muted rounded text-xs font-mono text-left truncate"
          dir="ltr"
        >
          {token}
        </code>
        <Button size="sm" variant="ghost" onClick={onStartEditing}>
          <Pencil className="h-4 w-4" />
        </Button>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-2">
      <Input
        value={draft}
        onChange={(e) => onDraftChange(e.target.value)}
        placeholder="my-custom-slug"
        dir="ltr"
        className="text-left font-mono text-sm"
        autoFocus
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            onSave();
          }
          if (e.key === "Escape") {
            onCancel();
          }
        }}
      />
      <Button size="sm" onClick={onSave} disabled={isSaving}>
        <Check className="h-4 w-4" />
      </Button>
      <Button size="sm" variant="ghost" onClick={onCancel}>
        <X className="h-4 w-4" />
      </Button>
    </div>
  );
}
