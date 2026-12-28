import { Check } from "lucide-react";
import type { EntityAssignmentOption } from "@/lib/entityAssignment";
import { cn } from "@/lib/utils";

interface EntityAssignmentOptionsProps {
  options: Array<EntityAssignmentOption>;
  selectedIds: Array<string>;
  disabled: boolean;
  emptyLabel: string;
  onToggle: (id: string) => void;
}

/** The options of the assignment dialog's open tab, with the picked ones marked. */
export function EntityAssignmentOptions({
  options,
  selectedIds,
  disabled,
  emptyLabel,
  onToggle,
}: EntityAssignmentOptionsProps) {
  return (
    <div className="max-h-80 overflow-y-auto rounded-md border">
      {options.length === 0 ? (
        <p className="p-6 text-center text-sm text-muted-foreground">
          {emptyLabel}
        </p>
      ) : (
        options.map((option) => {
          const selected = selectedIds.includes(option.id);
          return (
            <button
              key={option.id}
              type="button"
              disabled={disabled}
              onClick={() => onToggle(option.id)}
              className={cn(
                "flex w-full items-center justify-between border-b p-3 text-right last:border-b-0 hover:bg-muted/50 disabled:opacity-50",
                selected && "bg-primary/5",
              )}
            >
              <span className="min-w-0">
                <span className="block truncate font-medium">
                  {option.label}
                </span>
                {option.description && (
                  <span className="block truncate text-xs text-muted-foreground">
                    {option.description}
                  </span>
                )}
              </span>
              <span
                className={cn(
                  "mr-3 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border",
                  selected &&
                    "border-primary bg-primary text-primary-foreground",
                )}
              >
                {selected && <Check className="h-3.5 w-3.5" />}
              </span>
            </button>
          );
        })
      )}
    </div>
  );
}
