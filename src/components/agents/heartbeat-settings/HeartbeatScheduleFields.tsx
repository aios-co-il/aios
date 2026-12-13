import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  coreSettingsOf,
  type HeartbeatSettingsInput,
  type HeartbeatSettingsRow,
} from "./heartbeatSettings";

/** How often the heartbeat runs and between which hours. */
export function HeartbeatScheduleFields({
  settings,
  save,
}: {
  settings: HeartbeatSettingsRow | null | undefined;
  save: (input: HeartbeatSettingsInput) => void;
}) {
  const core = coreSettingsOf(settings);
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      <div>
        <Label className="text-xs">תדירות (שעות)</Label>
        <Select
          value={String(core.interval_hours)}
          onValueChange={(v) => save({ ...core, interval_hours: parseInt(v) })}
        >
          <SelectTrigger className="h-8 text-xs mt-1">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="4">כל 4 שעות</SelectItem>
            <SelectItem value="8">כל 8 שעות</SelectItem>
            <SelectItem value="12">כל 12 שעות</SelectItem>
            <SelectItem value="24">פעם ביום</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <HourInput
        label="שעת התחלה"
        value={core.active_hours_start}
        onChange={(hour) => save({ ...core, active_hours_start: hour })}
      />
      <HourInput
        label="שעת סיום"
        value={core.active_hours_end}
        onChange={(hour) => save({ ...core, active_hours_end: hour })}
      />
    </div>
  );
}

/** A labelled 0-23 hour input. */
function HourInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (hour: number) => void;
}) {
  return (
    <div>
      <Label className="text-xs">{label}</Label>
      <Input
        type="number"
        min={0}
        max={23}
        value={value}
        onChange={(e) => onChange(parseInt(e.target.value))}
        className="h-8 text-xs mt-1"
      />
    </div>
  );
}
