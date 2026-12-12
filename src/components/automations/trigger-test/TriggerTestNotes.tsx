import { AlertCircle } from "lucide-react";

/** Scheduled triggers take no inputs: the panel only offers to run. */
export function ScheduledNote() {
  return (
    <div className="rounded-lg border bg-muted/30 p-4 text-center space-y-3">
      <p className="text-sm text-muted-foreground">
        טריגר מתוזמן — אין צורך בפרמטרים. לחץ הרץ כדי להפעיל את האוטומציה כעת.
      </p>
    </div>
  );
}

/** Reminder that a test run is real: messages and emails really go out. */
export function RealRunNote() {
  return (
    <div className="flex items-start gap-2 text-xs text-muted-foreground bg-muted/30 rounded-lg p-3">
      <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
      <span>
        הבדיקה מריצה את האוטומציה הספציפית הזו בלבד, ללא השפעה על אוטומציות
        אחרות. פעולות אמיתיות (WhatsApp, אימייל, וכו') יבוצעו בפועל.
      </span>
    </div>
  );
}
