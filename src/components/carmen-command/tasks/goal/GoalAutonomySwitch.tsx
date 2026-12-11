import { Switch } from "@/components/ui/switch";

/** Switch for the autonomous plan-execute-verify engine of a goal. */
export function GoalAutonomySwitch({
  autonomous,
  onChange,
}: {
  autonomous: boolean;
  onChange: (autonomous: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between rounded-lg border p-3">
      <div>
        <p className="text-sm font-medium">מנוע אוטונומי</p>
        <p className="text-xs text-muted-foreground">
          כרמן מתכננת, מבצעת ומאמתת בלולאה עד שהיעד מושג. פעולות רגישות עדיין
          עוברות אישור.
        </p>
      </div>
      <Switch checked={autonomous} onCheckedChange={onChange} />
    </div>
  );
}
