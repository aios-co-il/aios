/** A single status-or-stage picker for one scope, optionally with "any change". */
import { useMemo } from "react";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  encodeStatusSelection,
  resolveStoredStatusSelection,
  type StatusStageScope,
} from "../../../../supabase/functions/_shared/automation-status/selection.ts";
import { type CatalogOption, scopeGroups, useLeadCatalog } from "./catalog";

interface StatusStageSelectProps {
  tenantId?: string | null;
  scope: StatusStageScope;
  value?: string;
  onChange: (value: string) => void;
  includeAny?: boolean;
  anyLabel?: string;
  placeholder?: string;
  triggerClassName?: string;
}

export function StatusStageSelect({
  tenantId,
  scope,
  value,
  onChange,
  includeAny = false,
  anyLabel = "כל שינוי",
  placeholder = "בחר סטטוס או שלב",
  triggerClassName,
}: StatusStageSelectProps) {
  const { leadStatuses, pipelineStages, loading } = useLeadCatalog(
    tenantId,
    scope === "lead" && !!tenantId,
  );
  const groups = useMemo(
    () => scopeGroups(scope, leadStatuses, pipelineStages),
    [scope, leadStatuses, pipelineStages],
  );

  const options = groups.flatMap((group) => group.options);
  const displayValue =
    !value || (includeAny && value === "any")
      ? includeAny
        ? "any"
        : undefined
      : resolveStoredStatusSelection(value, options);

  return (
    <Select value={displayValue} onValueChange={onChange}>
      <SelectTrigger className={triggerClassName || "text-right"}>
        <SelectValue
          placeholder={loading ? "טוען סטטוסים ושלבים..." : placeholder}
        />
      </SelectTrigger>
      <SelectContent className="bg-background z-[100]">
        {includeAny && <SelectItem value="any">{anyLabel}</SelectItem>}
        {groups.map((group) => (
          <SelectGroup key={group.label}>
            <SelectLabel>{group.label}</SelectLabel>
            {group.options.length === 0 ? (
              <SelectItem value={`__empty_${group.label}`} disabled>
                אין ערכים
              </SelectItem>
            ) : (
              group.options.map((option: CatalogOption) => (
                <SelectItem
                  key={encodeStatusSelection(option.kind, option.value)}
                  value={encodeStatusSelection(option.kind, option.value)}
                >
                  {option.label}
                </SelectItem>
              ))
            )}
          </SelectGroup>
        ))}
      </SelectContent>
    </Select>
  );
}
