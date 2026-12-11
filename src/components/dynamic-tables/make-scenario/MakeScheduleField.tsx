import { Clock } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Label } from "@/components/ui/label";
import { MakeOptionSelect } from "./MakeOptionSelect";
import { scheduleOptions } from "./makeSyncOptions";

/** The auto-sync schedule, with a reminder that Make.com runs the schedule. */
export function MakeScheduleField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-2">
      <Label className="flex items-center gap-2">
        <Clock className="h-4 w-4" />
        תזמון סנכרון אוטומטי
      </Label>
      <MakeOptionSelect
        value={value}
        onChange={onChange}
        options={scheduleOptions}
      />
      {value !== "manual" && (
        <Alert>
          <Clock className="h-4 w-4" />
          <AlertDescription>
            לתזמון אוטומטי יש להגדיר את ה-Scheduling בתוך Make.com עצמו.
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}
