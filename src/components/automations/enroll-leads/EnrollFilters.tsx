import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useLeadPipelineStages } from "@/hooks/useLeadPipelineStages";
import { useLeadStatuses } from "@/hooks/useLeadStatuses";

type EnrollFiltersProps = {
  stage: string;
  onStageChange: (stage: string) => void;
  excluded: Array<string>;
  onExcludedChange: (excluded: Array<string>) => void;
};

/** Which leads to offer: the pipeline stage, and the response statuses to skip. */
export function EnrollFilters({
  stage,
  onStageChange,
  excluded,
  onExcludedChange,
}: EnrollFiltersProps) {
  const { activeStages } = useLeadPipelineStages();
  const { activeStatuses } = useLeadStatuses();

  function toggle(key: string, checked: boolean) {
    onExcludedChange(
      checked ? [...excluded, key] : excluded.filter((k) => k !== key),
    );
  }

  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <Label id="enroll-stage-label">לידים בשלב</Label>
        <Select value={stage} onValueChange={onStageChange}>
          <SelectTrigger aria-labelledby="enroll-stage-label">
            <SelectValue placeholder="בחר שלב במשפך" />
          </SelectTrigger>
          <SelectContent>
            {activeStages.map((s) => (
              <SelectItem key={s.stage_key} value={s.stage_key}>
                {s.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1">
        <Label>לדלג על לידים בסטטוס</Label>
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          {activeStatuses.map((s) => (
            <label
              key={s.status_key}
              className="flex items-center gap-1.5 text-sm"
            >
              <Checkbox
                checked={excluded.includes(s.status_key)}
                onCheckedChange={(v) => toggle(s.status_key, v === true)}
              />
              {s.label}
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}
