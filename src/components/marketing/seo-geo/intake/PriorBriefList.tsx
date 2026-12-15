import { Label } from "@/components/ui/label";
import type { SeoPriorBrief } from "@/lib/seoGeoClientIntake";
import { cn } from "@/lib/utils";
import type { useIntakeForm } from "./useIntakeForm";

/** The client's prior briefs; choosing one continues from it. */
export function PriorBriefList({
  briefs,
  form,
}: {
  briefs: Array<SeoPriorBrief>;
  form: ReturnType<typeof useIntakeForm>;
}) {
  const { path, selectedBriefId, setPath, setSelectedBriefId } = form;
  return (
    <div className="space-y-2">
      <Label>בריפים קיימים ללקוח</Label>
      <div className="grid gap-2">
        {briefs.map((brief) => (
          <BriefRow
            key={brief.id}
            brief={brief}
            active={path === "pick_brief" && selectedBriefId === brief.id}
            onSelect={() => {
              setPath("pick_brief");
              setSelectedBriefId(brief.id);
            }}
          />
        ))}
      </div>
    </div>
  );
}

/** One prior brief. */
function BriefRow({
  brief,
  active,
  onSelect,
}: {
  brief: SeoPriorBrief;
  active: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        "w-full rounded-lg border p-3 text-right text-xs transition",
        active
          ? "border-emerald-500 bg-emerald-50"
          : "bg-background hover:bg-muted/50",
      )}
    >
      <div className="font-semibold">{brief.title || "בריף ללא כותרת"}</div>
      <p className="mt-1 line-clamp-2 text-[10px] text-muted-foreground">
        {brief.excerpt}
      </p>
    </button>
  );
}
