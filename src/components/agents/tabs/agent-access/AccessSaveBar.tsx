import { Loader2, Save, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

/** The save button and the "everything on by default" note with the off count. */
export function AccessSaveBar({
  onSave,
  saving,
  totalOff,
}: {
  onSave: () => void;
  saving: boolean;
  totalOff: number;
}) {
  return (
    <div className="flex items-center justify-between">
      <Button onClick={onSave} disabled={saving} className="gap-1.5">
        {saving ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Save className="h-4 w-4" />
        )}
        שמור גישות
      </Button>
      <div className="text-right">
        <p className="text-sm text-muted-foreground flex items-center gap-2 justify-end">
          <ShieldCheck className="h-4 w-4 text-emerald-500" />
          הסוכן ניגש לכל הכלים, האינטגרציות והסקינז כברירת מחדל. כבה כאן מה שלא
          רוצה שישתמש בו.
          {totalOff > 0 && (
            <Badge variant="outline" className="text-[10px]">
              {totalOff} מכובים
            </Badge>
          )}
        </p>
      </div>
    </div>
  );
}
