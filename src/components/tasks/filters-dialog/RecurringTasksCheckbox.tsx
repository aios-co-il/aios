/** The "show recurring tasks before they are due" switch. */
import { Repeat } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";

export function RecurringTasksCheckbox(props: {
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-start gap-2 rounded-lg border p-3 cursor-pointer hover:bg-muted/40">
      <Checkbox
        checked={props.checked}
        onCheckedChange={(checked) => props.onChange(Boolean(checked))}
        className="mt-0.5"
      />
      <span className="space-y-0.5">
        <span className="flex items-center gap-1.5 text-sm font-medium">
          <Repeat className="h-3.5 w-3.5 text-muted-foreground" />
          הצג משימות חוזרות לפני מועדן
        </span>
        <span className="block text-xs text-muted-foreground leading-snug">
          לעריכה ותצוגה אצלך ואצל קמפיינרים — גם כשהמועד עוד לא הגיע.
        </span>
      </span>
    </label>
  );
}
