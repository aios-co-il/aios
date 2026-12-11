import { CheckCircle2, WandSparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { isEntryApproved } from "@/lib/seoGeoCalendar";
import type { SeoGeoCalendarEntry } from "@/lib/seoGeoDb";
import { cn } from "@/lib/utils";

/** One calendar entry: its approval and writing state, and the actions that fit it. */
export function GanttChip({
  entry,
  compact = false,
  onApprove,
  onRevoke,
  onGenerate,
  onPreview,
  onPublish,
}: {
  entry: SeoGeoCalendarEntry;
  compact?: boolean;
  onApprove: () => void;
  onRevoke: () => void;
  onGenerate: () => void;
  onPreview: () => void;
  onPublish: () => void;
}) {
  const approved = isEntryApproved(entry.approval_status);
  return (
    <div
      className={cn(
        "rounded border bg-background leading-tight",
        compact ? "p-1 text-[9px]" : "p-2 text-xs",
      )}
    >
      <div className={cn("font-semibold", compact ? "truncate" : "")}>
        {entry.title}
      </div>
      <div className="mt-1 flex flex-wrap gap-1">
        <Badge
          variant="outline"
          className={cn(
            compact ? "h-4 px-1 text-[8px]" : "text-[10px]",
            approved
              ? "border-emerald-500 text-emerald-700"
              : "border-amber-400 text-amber-700",
          )}
        >
          {entry.approval_status === "auto_approved"
            ? "אושר (כרמן)"
            : approved
              ? "אושר"
              : "לא אושר"}
        </Badge>
        <Badge
          variant="secondary"
          className={compact ? "h-4 px-1 text-[8px]" : "text-[10px]"}
        >
          {entry.generation_status}
        </Badge>
      </div>
      <div className={cn("mt-1 flex flex-wrap gap-2", compact && "gap-0.5")}>
        {!approved ? (
          <button
            type="button"
            className="text-emerald-600 underline"
            onClick={onApprove}
          >
            אשר
          </button>
        ) : (
          <button
            type="button"
            className="text-muted-foreground underline"
            onClick={onRevoke}
          >
            בטל
          </button>
        )}
        <button type="button" className="underline" onClick={onPreview}>
          פריוויו
        </button>
        {approved && entry.generation_status === "planned" ? (
          <button
            type="button"
            className="text-violet-600 underline"
            onClick={onGenerate}
          >
            <WandSparkles className="inline h-2.5 w-2.5" />
            כתוב
          </button>
        ) : null}
        {entry.generation_status === "draft" ? (
          <button
            type="button"
            className="text-blue-600 underline"
            onClick={onPublish}
          >
            פרסם
          </button>
        ) : null}
        {entry.live_url ? (
          <a
            href={entry.live_url}
            target="_blank"
            rel="noreferrer"
            className="text-emerald-700 underline"
          >
            <CheckCircle2 className="inline h-2.5 w-2.5" />
          </a>
        ) : null}
      </div>
    </div>
  );
}
