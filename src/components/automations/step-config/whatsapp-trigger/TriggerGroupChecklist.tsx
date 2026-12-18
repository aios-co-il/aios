import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import type { TriggerGroupRow } from "./types";

/** Checkboxes over the tenant's groups, for groups to include or to exclude. */
export function TriggerGroupChecklist({
  label,
  groups,
  selectedIds,
  countSuffix,
  onChange,
}: {
  label: string;
  groups: Array<TriggerGroupRow> | undefined;
  selectedIds: Array<string> | undefined;
  countSuffix: string;
  onChange: (ids: Array<string>) => void;
}) {
  const ids = selectedIds || [];
  return (
    <div className="space-y-2">
      <Label className="text-right block">{label}</Label>
      <div className="border rounded-md p-2 max-h-48 overflow-y-auto space-y-1">
        {(groups || []).map((g) => (
          <label
            key={g.id}
            className="flex items-center gap-2 cursor-pointer hover:bg-muted/50 rounded p-1 justify-end"
          >
            <span className="text-sm">{g.group_name}</span>
            <Checkbox
              checked={ids.includes(g.id)}
              onCheckedChange={(checked) =>
                onChange(
                  checked ? [...ids, g.id] : ids.filter((id) => id !== g.id),
                )
              }
            />
          </label>
        ))}
        {(!groups || groups.length === 0) && (
          <p className="text-xs text-muted-foreground text-center py-2">
            אין קבוצות
          </p>
        )}
      </div>
      {(selectedIds?.length || 0) > 0 && (
        <p className="text-xs text-muted-foreground text-right">
          {ids.length} {countSuffix}
        </p>
      )}
    </div>
  );
}
