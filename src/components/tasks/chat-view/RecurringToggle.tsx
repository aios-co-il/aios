import { Repeat } from "lucide-react";
import { cn } from "@/lib/utils";

/** Shows recurring tasks before their due time too. */
export function RecurringToggle({
  value,
  onChange,
}: {
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!value)}
      className={cn(
        "w-full h-7 rounded-md text-[11px] font-semibold transition-colors inline-flex items-center justify-center gap-1 px-2",
        value
          ? "bg-brand-accent/10 text-foreground border border-brand-accent/30"
          : "text-muted-foreground hover:bg-muted/60 border border-transparent",
      )}
      title="הצג משימות חוזרות גם לפני מועד הביצוע"
    >
      <Repeat className="h-3 w-3 shrink-0" />
      משימות חוזרות
    </button>
  );
}
