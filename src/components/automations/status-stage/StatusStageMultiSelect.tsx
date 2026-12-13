/** A multi-select of statuses and stages across scopes; none selected means any change. */
import { useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  encodeStatusSelection,
  resolveStoredStatusSelection,
  type StatusStageScope,
} from "../../../../supabase/functions/_shared/automation-status/selection.ts";
import {
  type CatalogGroup,
  type CatalogOption,
  isOptionSelected,
  scopeGroups,
  useLeadCatalog,
} from "./catalog";

export function StatusStageMultiSelect({
  tenantId,
  scopes,
  value,
  onChange,
}: {
  tenantId?: string | null;
  scopes: Array<StatusStageScope>;
  value: Array<string>;
  onChange: (value: Array<string>) => void;
}) {
  const { leadStatuses, pipelineStages, loading } = useLeadCatalog(
    tenantId,
    scopes.includes("lead") && !!tenantId,
  );

  const groups = useMemo((): Array<CatalogGroup> => {
    const collected: Array<CatalogGroup> = [];
    const seen = new Set<string>();
    for (const scope of scopes) {
      for (const group of scopeGroups(scope, leadStatuses, pipelineStages)) {
        if (seen.has(group.label)) {
          continue;
        }
        seen.add(group.label);
        collected.push(group);
      }
    }
    return collected;
  }, [scopes, leadStatuses, pipelineStages]);

  const options = groups.flatMap((group) => group.options);
  const selectedLabels = options
    .filter((option) => isOptionSelected(value, option, options))
    .map((option) => option.label);
  const summary =
    selectedLabels.length === 0
      ? "כל שינוי"
      : selectedLabels.length <= 2
        ? selectedLabels.join(" / ")
        : `${selectedLabels.length} נבחרו`;

  const toggle = (option: CatalogOption) => {
    const encoded = encodeStatusSelection(option.kind, option.value);
    const checked = isOptionSelected(value, option, options);
    if (checked) {
      onChange(
        value.filter(
          (item) =>
            item !== encoded &&
            resolveStoredStatusSelection(item, options) !== encoded,
        ),
      );
      return;
    }
    onChange([...value.filter((item) => item !== "any"), encoded]);
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className="w-full justify-between text-right font-normal"
        >
          <span className="truncate">{loading ? "טוען..." : summary}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-3" align="end">
        <div
          className="max-h-72 space-y-3 overflow-y-auto text-right"
          dir="rtl"
        >
          <button
            type="button"
            className="text-xs text-muted-foreground underline"
            onClick={() => onChange([])}
          >
            כל שינוי
          </button>
          {groups.map((group) => (
            <div key={group.label} className="space-y-1">
              <p className="text-xs font-semibold">{group.label}</p>
              {group.options.length === 0 ? (
                <p className="text-xs text-muted-foreground">אין ערכים</p>
              ) : (
                group.options.map((option) => {
                  const encoded = encodeStatusSelection(
                    option.kind,
                    option.value,
                  );
                  const checked = isOptionSelected(value, option, options);
                  return (
                    <label
                      key={encoded}
                      className="flex items-center gap-2 rounded px-1 py-1 hover:bg-muted"
                    >
                      <Checkbox
                        checked={checked}
                        onCheckedChange={() => toggle(option)}
                      />
                      <span className="text-sm">{option.label}</span>
                    </label>
                  );
                })
              )}
            </div>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
