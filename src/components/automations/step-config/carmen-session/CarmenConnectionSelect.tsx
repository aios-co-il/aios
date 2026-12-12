import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { connectionLabel } from "@/lib/whatsappConnectionLabel";
import type { CarmenFieldProps, CarmenWaConnection } from "./types";

interface CarmenConnectionSelectProps extends CarmenFieldProps {
  connections: Array<CarmenWaConnection> | undefined;
}

/** Pins the session to one WhatsApp connection, or leaves it on all of them. */
export function CarmenConnectionSelect({
  connections,
  configuration,
  onConfigChange,
}: CarmenConnectionSelectProps) {
  const selected = connections?.find(
    (c) => c.id === configuration?.carmen_integration_id,
  );
  return (
    <div className="space-y-2 pt-2 border-t border-red-500/20">
      <Label className="text-right block font-semibold">
        חיבור WhatsApp לכרמן
      </Label>
      {connections && connections.length > 0 ? (
        <Select
          value={configuration?.carmen_integration_id || "all"}
          onValueChange={(v) =>
            onConfigChange("carmen_integration_id", v === "all" ? "" : v)
          }
        >
          <SelectTrigger className="text-right">
            <SelectValue placeholder="כל החיבורים" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">כל החיבורים (Green API + מאנוס)</SelectItem>
            {connections.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {connectionLabel(c)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : (
        <p className="text-xs text-muted-foreground text-right">
          לא נמצאו חיבורי WhatsApp פעילים.
        </p>
      )}
      {configuration?.carmen_integration_id && (
        <div className="flex items-center gap-1 bg-green-500/10 border border-green-500/30 rounded p-2">
          <span className="text-xs text-green-600 text-right flex-1">
            ✅ כרמן תגיב רק דרך חיבור זה
          </span>
        </div>
      )}
      {selected?.integration_type === "meta_whatsapp" && (
        <div className="bg-blue-500/10 border border-blue-500/30 rounded p-2">
          <p className="text-xs text-blue-600 text-right">
            ℹ️ Meta WhatsApp API אינו תומך בקבוצות כלל — בחיבור זה כרמן תגיב
            בשיחות פרטיות בלבד, ולא תוכל לשלוח לקבוצות גם אם יוגדרו כאן.
          </p>
        </div>
      )}
    </div>
  );
}
