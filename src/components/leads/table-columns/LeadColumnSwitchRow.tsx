/** One column in the lead table columns dialog: its name and an on/off switch. */
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

/** `fieldKey` names the switch's id; `onToggle` gets the new state. */
export function LeadColumnSwitchRow(props: {
  fieldKey: string;
  label: string;
  checked: boolean;
  disabled: boolean;
  onToggle: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-md border px-3 py-2">
      <Label htmlFor={`lead-col-${props.fieldKey}`} className="cursor-pointer">
        {props.label}
      </Label>
      <Switch
        id={`lead-col-${props.fieldKey}`}
        checked={props.checked}
        disabled={props.disabled}
        onCheckedChange={props.onToggle}
      />
    </div>
  );
}
