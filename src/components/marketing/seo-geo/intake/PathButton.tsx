import type { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

/** One way to make the brief. */
export function PathButton({
  active,
  title,
  subtitle,
  icon: Icon,
  onClick,
}: {
  active: boolean;
  title: string;
  subtitle: string;
  icon: typeof Sparkles;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-xl border p-3 text-right",
        active
          ? "border-emerald-500 bg-emerald-50 ring-2 ring-emerald-500/10"
          : "hover:bg-muted/50",
      )}
    >
      <div className="flex items-center gap-2 text-xs font-bold">
        <Icon className="h-3.5 w-3.5 text-emerald-600" />
        {title}
      </div>
      <div className="mt-1 text-[10px] text-muted-foreground">{subtitle}</div>
    </button>
  );
}
