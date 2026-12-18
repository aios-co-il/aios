import { cn } from "@/lib/utils";
import { Check, Pencil, Trash2 } from "lucide-react";
import {
  copyBlockLabel,
  type StoredCopyVariation,
} from "@/components/marketing/departments/creative/copyVariations";

interface Props {
  item: StoredCopyVariation;
  onToggleApprove: (id: string) => void;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
}

/** A variation's label with its edit, delete and approve buttons. */
export function CopyVariationToolbar({
  item,
  onToggleApprove,
  onEdit,
  onDelete,
}: Props) {
  return (
    <div className="mb-2 flex items-start justify-between gap-2">
      <div className="flex min-w-0 items-center gap-1">
        <div
          className="truncate text-sm font-semibold [unicode-bidi:plaintext]"
          dir="auto"
        >
          {copyBlockLabel(item)}
        </div>
        <button
          type="button"
          onClick={() => onEdit(item.id)}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary"
          aria-label={`ערוך וריאציה ${item.key}`}
          title="ערוך וריאציה זו בלבד"
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          onClick={() => onDelete(item.id)}
          className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
          aria-label={`מחק וריאציה ${item.key}`}
          title="מחק וריאציה זו"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onToggleApprove(item.id)}
          className={cn(
            "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-colors",
            item.approved
              ? "border-primary bg-primary text-primary-foreground hover:bg-primary/90"
              : "text-muted-foreground hover:bg-muted hover:text-foreground",
          )}
          aria-label={item.approved ? "בטל אישור וריאציה" : "אשר וריאציה"}
          title={item.approved ? "מאושר — לחץ לביטול" : "לחץ לאישור"}
        >
          <Check className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
