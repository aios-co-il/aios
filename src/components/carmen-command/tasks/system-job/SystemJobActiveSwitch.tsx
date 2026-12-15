import { Switch } from "@/components/ui/switch";

/** Switch that pauses or resumes a job's future runs. */
export function SystemJobActiveSwitch({
  active,
  onChange,
}: {
  active: boolean;
  onChange: (active: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between rounded-lg border p-3">
      <div>
        <p className="text-sm font-medium">פעילה</p>
        <p className="text-xs text-muted-foreground">
          כיבוי עוצר את הריצות הבאות. ריצות שפוספסו לא מושלמות בדיעבד.
        </p>
      </div>
      <Switch checked={active} onCheckedChange={onChange} />
    </div>
  );
}
