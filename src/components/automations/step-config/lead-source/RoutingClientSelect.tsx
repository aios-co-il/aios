import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useRoutingClients } from "./useRoutingClients";

/** The client that receives the form's leads; later steps get its phone and name. */
export function RoutingClientSelect({
  tenantId,
  value,
  onChange,
}: {
  tenantId: string | undefined;
  value: string | null | undefined;
  onChange: (clientId: string | null) => void;
}) {
  const { data: clients = [] } = useRoutingClients(tenantId, true);
  return (
    <div className="space-y-2">
      <Label className="block text-right">הלקוח שיקבל לידים מהטופס</Label>
      <Select
        value={value || "none"}
        onValueChange={(v) => onChange(v === "none" ? null : v)}
      >
        <SelectTrigger className="text-right">
          <SelectValue placeholder="בחר לקוח" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="none">ללא ניתוב ללקוח</SelectItem>
          {clients.map((client) => (
            <SelectItem key={client.id} value={client.id}>
              {client.name || client.contact_name || client.id}
              {client.phone ? ` — ${client.phone}` : ""}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <p className="text-right text-xs text-muted-foreground">
        הפעולות הבאות יקבלו את {"{{client_phone}}"}, {"{{client_name}}"} ואת{" "}
        {"{{form_qa_summary}}"}.
      </p>
    </div>
  );
}
