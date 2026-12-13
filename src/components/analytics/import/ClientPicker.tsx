import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type ClientPickerProps = {
  clients: Array<{ id: string; name: string }>;
  value: string;
  onChange: (clientId: string) => void;
};

/** Optional client the imported sessions belong to. */
export function ClientPicker({ clients, value, onChange }: ClientPickerProps) {
  return (
    <div className="space-y-2">
      <Label>שייך ללקוח (אופציונלי)</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger>
          <SelectValue placeholder="בחר לקוח" />
        </SelectTrigger>
        <SelectContent>
          {clients.map((client) => (
            <SelectItem key={client.id} value={client.id}>
              {client.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
