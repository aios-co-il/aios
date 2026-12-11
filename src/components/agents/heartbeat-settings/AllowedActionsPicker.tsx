import { Label } from "@/components/ui/label";
import { ALLOWED_ACTION_OPTIONS } from "./heartbeatSettings";

/** Toggle chips for the actions the heartbeat may take. */
export function AllowedActionsPicker({
  allowedActions,
  onChange,
}: {
  allowedActions: Array<string>;
  onChange: (actions: Array<string>) => void;
}) {
  return (
    <div>
      <Label className="text-xs mb-2 block">פעולות מותרות</Label>
      <div className="flex flex-wrap gap-2">
        {ALLOWED_ACTION_OPTIONS.map((action) => {
          const isActive = allowedActions.includes(action.key);
          return (
            <button
              key={action.key}
              type="button"
              onClick={() =>
                onChange(
                  isActive
                    ? allowedActions.filter((a) => a !== action.key)
                    : [...allowedActions, action.key],
                )
              }
              className={`text-xs px-3 py-1.5 rounded-full border transition-all ${
                isActive
                  ? "bg-primary/10 border-primary text-primary"
                  : "bg-muted border-border text-muted-foreground"
              }`}
            >
              {action.icon} {action.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
