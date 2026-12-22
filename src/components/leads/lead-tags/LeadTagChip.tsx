import { X } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { softColorChipStyle } from "../softColorChip";
import type { ChatTag } from "./chatTag";

interface LeadTagChipProps {
  tag: ChatTag;
  /** Shows an ✕ that removes the tag from the lead. */
  onRemove?: () => void;
  removeDisabled?: boolean;
}

/**
 * One lead tag as a soft chip in the tag's colour with theme text. A long
 * name is cut with an ellipsis and shown whole on hover.
 */
export function LeadTagChip({
  tag,
  onRemove,
  removeDisabled,
}: LeadTagChipProps) {
  return (
    <Badge
      variant="outline"
      title={tag.name}
      className="h-5 max-w-[10rem] gap-1 rounded-full px-2 py-0 text-[11px] font-medium text-foreground"
      style={softColorChipStyle(tag.color)}
    >
      <span
        className="h-1.5 w-1.5 shrink-0 rounded-full"
        style={{ backgroundColor: tag.color }}
        aria-hidden="true"
      />
      <span className="min-w-0 truncate">{tag.name}</span>
      {onRemove && (
        <button
          type="button"
          aria-label={`הסר תגית ${tag.name}`}
          disabled={removeDisabled}
          className="-me-1 shrink-0 rounded-full p-0.5 hover:bg-black/10"
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            onRemove();
          }}
        >
          <X className="h-3 w-3" aria-hidden="true" />
        </button>
      )}
    </Badge>
  );
}
