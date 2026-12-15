import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import type { DelayChange } from "../DelayStepConfig";

/**
 * The response statuses that also end the wait, shown while the step requires
 * the lead to keep its status; nothing renders until the tenant has statuses.
 */
export function StopStatusesFieldset({
  statuses: responseStatuses,
  stops,
  onChange,
}: {
  statuses: Array<{ status_key: string; label: string }>;
  stops: Array<string>;
  onChange: DelayChange;
}) {
  function toggleStop(statusKey: string, checked: boolean) {
    const next = checked
      ? [...stops, statusKey]
      : stops.filter((key) => key !== statusKey);
    onChange("delay_stop_response_statuses", next);
  }

  if (responseStatuses.length === 0) {
    return null;
  }
  return (
    <fieldset className="space-y-2">
      <legend className="text-right block text-sm font-medium">
        לעצור גם אם הליד קיבל אחד מהסטטוסים
      </legend>
      {responseStatuses.map((status) => {
        const id = `delay-stop-${status.status_key}`;
        return (
          <div key={status.status_key} className="flex items-center gap-2">
            <Checkbox
              id={id}
              checked={stops.includes(status.status_key)}
              onCheckedChange={(checked) =>
                toggleStop(status.status_key, checked === true)
              }
            />
            <Label htmlFor={id}>{status.label}</Label>
          </div>
        );
      })}
    </fieldset>
  );
}
