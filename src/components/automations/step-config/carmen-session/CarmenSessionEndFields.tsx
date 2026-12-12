import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { CarmenFieldProps } from "./types";

/** The word that ends a session, and the idle timeout that closes it. */
export function CarmenSessionEndFields({
  configuration,
  onConfigChange,
}: CarmenFieldProps) {
  return (
    <>
      <div className="space-y-2">
        <Label className="text-right block font-semibold">מילת סיום שיחה</Label>
        <Input
          value={configuration?.end_keyword || "סיימנו"}
          onChange={(e) => onConfigChange("end_keyword", e.target.value)}
          placeholder="סיימנו"
          className="text-right"
          dir="rtl"
        />
        <p className="text-xs text-muted-foreground text-right">
          כשהמשתמש כותב מילה זו — השיחה נסגרת
        </p>
      </div>

      <div className="space-y-2">
        <Label className="text-right block font-semibold">
          סגירת שיחה אוטומטית לאחר X דקות דומייה
        </Label>
        <div className="flex items-center gap-2">
          <Input
            type="number"
            min={0}
            max={1440}
            value={configuration?.session_timeout_minutes ?? 60}
            onChange={(e) =>
              onConfigChange(
                "session_timeout_minutes",
                parseInt(e.target.value) || 0,
              )
            }
            className="w-24 text-center"
          />
          <span className="text-sm text-muted-foreground">
            דקות (0 = ללא הגבלה)
          </span>
        </div>
        <p className="text-xs text-muted-foreground text-right">
          אם אין פעילות בשיחה לאחר מספר הדקות הזה, השיחה תיסגר אוטומטית
        </p>
      </div>
    </>
  );
}
