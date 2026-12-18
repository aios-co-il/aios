import { cn } from "@/lib/utils";
import type { StoredCopyVariation } from "@/components/marketing/departments/creative/copyVariations";
import { CopyVariationToolbar } from "./CopyVariationToolbar";
import { previewLines } from "./previewLines";

interface Props {
  item: StoredCopyVariation;
  onToggleApprove: (id: string) => void;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
}

/** One variation: toolbar, concept, and a preview that toggles approval. */
export function CopyVariationCard({
  item,
  onToggleApprove,
  onEdit,
  onDelete,
}: Props) {
  const preview = previewLines(item.text);
  return (
    <div
      className={cn(
        "rounded-xl border p-3 text-right transition-colors",
        item.approved
          ? "border-emerald-400 bg-emerald-50/70 ring-1 ring-emerald-300"
          : "bg-muted/20",
      )}
    >
      <CopyVariationToolbar
        item={item}
        onToggleApprove={onToggleApprove}
        onEdit={onEdit}
        onDelete={onDelete}
      />
      {item.conceptName && (
        <p className="mb-1 text-[10px] text-muted-foreground">
          קונספט: {item.conceptName}
        </p>
      )}
      <button
        type="button"
        onClick={() => onToggleApprove(item.id)}
        className="w-full text-right"
      >
        {item.headline && (
          <p
            className="text-xs font-medium leading-relaxed [unicode-bidi:plaintext]"
            dir="auto"
          >
            {item.headline}
          </p>
        )}
        {preview && preview !== item.headline && (
          <p
            className="mt-1 line-clamp-4 whitespace-pre-wrap text-[11px] leading-relaxed text-muted-foreground [unicode-bidi:plaintext]"
            dir="auto"
          >
            {preview}
          </p>
        )}
        {item.cta && item.cta !== item.headline && (
          <p
            className="mt-1 text-[11px] text-muted-foreground [unicode-bidi:plaintext]"
            dir="auto"
          >
            CTA: {item.cta}
          </p>
        )}
        <div className="mt-2 text-[10px] font-medium text-muted-foreground">
          {item.approved ? "מאושר להעברה" : "לחצו לאישור"}
        </div>
      </button>
    </div>
  );
}
