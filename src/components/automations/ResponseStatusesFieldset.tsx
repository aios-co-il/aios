import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

/** A checklist of the tenant's response statuses; nothing renders until the tenant has some. */
export function ResponseStatusesFieldset({
  legend,
  idPrefix,
  statuses,
  selected,
  onChange,
}: {
  legend: string;
  /** Keeps the checkbox ids apart when a page shows two of these. */
  idPrefix: string;
  statuses: Array<{ status_key: string; label: string }>;
  selected: Array<string>;
  onChange: (selected: Array<string>) => void;
}) {
  function toggle(statusKey: string, checked: boolean) {
    onChange(
      checked
        ? [...selected, statusKey]
        : selected.filter((key) => key !== statusKey),
    );
  }

  if (statuses.length === 0) {
    return null;
  }
  return (
    <fieldset className="space-y-2">
      <legend className="text-right block text-sm font-medium">{legend}</legend>
      {statuses.map((status) => {
        const id = `${idPrefix}-${status.status_key}`;
        return (
          <div key={status.status_key} className="flex items-center gap-2">
            <Checkbox
              id={id}
              checked={selected.includes(status.status_key)}
              onCheckedChange={(checked) =>
                toggle(status.status_key, checked === true)
              }
            />
            <Label htmlFor={id}>{status.label}</Label>
          </div>
        );
      })}
    </fieldset>
  );
}
