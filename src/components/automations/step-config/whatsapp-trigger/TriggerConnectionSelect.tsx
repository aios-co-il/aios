import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface ConnectionRow {
  id: string;
  settings: unknown;
  user_id: string | null;
  instance_id: string | null;
}

/** Limits the trigger to one Green API connection (by its user), or all of them. */
export function TriggerConnectionSelect({
  integrations,
  value,
  onChange,
}: {
  integrations: Array<ConnectionRow>;
  value: string | undefined;
  onChange: (userId: string) => void;
}) {
  const selectable = integrations.filter(
    (integration): integration is ConnectionRow & { user_id: string } =>
      integration.user_id !== null,
  );
  return (
    <div className="space-y-2">
      <Label className="text-right block">חיבור Green API</Label>
      <Select
        value={value || "all"}
        onValueChange={(v) => onChange(v === "all" ? "" : v)}
      >
        <SelectTrigger className="text-right">
          <SelectValue placeholder="כל החיבורים" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">כל החיבורים</SelectItem>
          {selectable.map((int) => (
            <SelectItem key={int.id} value={int.user_id}>
              {(int.settings as { display_name?: string } | null)
                ?.display_name || `חיבור ${int.instance_id}`}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
