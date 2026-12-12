import { RadioGroupItem } from "@/components/ui/radio-group";
import { Badge } from "@/components/ui/badge";
import type { VisibilityOption } from "./visibilityOptions";

/** One radio option with its icon, label, badge and description. */
export function VisibilityOptionRow({
  opt,
  integrationId,
  selected,
  pending,
}: {
  opt: VisibilityOption;
  integrationId: string;
  selected: boolean;
  pending: boolean;
}) {
  return (
    <label
      htmlFor={`vis-${opt.value}-${integrationId}`}
      className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors
              ${
                selected
                  ? "border-primary bg-primary/5"
                  : "border-border hover:bg-accent/40"
              }
              ${pending ? "opacity-60 pointer-events-none" : ""}
            `}
    >
      <RadioGroupItem
        value={opt.value}
        id={`vis-${opt.value}-${integrationId}`}
        className="shrink-0"
      />
      <div className="flex items-center gap-2 shrink-0">
        <opt.Icon className={opt.iconClass} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="font-medium text-sm">{opt.label}</span>
          {opt.badge && (
            <Badge variant="secondary" className="text-xs py-0">
              {opt.badge}
            </Badge>
          )}
        </div>
        <p className="text-xs text-muted-foreground mt-0.5">
          {opt.description}
        </p>
      </div>
    </label>
  );
}
