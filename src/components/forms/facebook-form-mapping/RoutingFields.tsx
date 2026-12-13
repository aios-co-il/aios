import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { FormMappingSection } from "./useFormMappingSection";

/** The form's default agency, receiving client and CRM-lead switch. */
export function RoutingFields({ m }: { m: FormMappingSection }) {
  return (
    <>
      <div className="space-y-2 border-t pt-4">
        <Label>סוכנות ברירת מחדל ללידים מטופס זה</Label>
        <Select value={m.selectedAgency} onValueChange={m.setSelectedAgency}>
          <SelectTrigger>
            <SelectValue placeholder="בחר סוכנות (אופציונלי)" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">ללא סוכנות</SelectItem>
            {m.agencies.map((agency) => (
              <SelectItem key={agency.id} value={agency.id}>
                {agency.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">
          לידים מטופס זה ישויכו אוטומטית לסוכנות שנבחרה
        </p>
      </div>

      <div className="space-y-2">
        <Label>הלקוח שיקבל את הלידים מטופס זה</Label>
        <Select value={m.selectedClient} onValueChange={m.setSelectedClient}>
          <SelectTrigger>
            <SelectValue placeholder="בחר לקוח" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">ללא ניתוב ללקוח</SelectItem>
            {m.clients.map((client) => (
              <SelectItem key={client.id} value={client.id}>
                {client.name || client.contact_name || client.id}
                {client.phone ? ` — ${client.phone}` : ""}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">
          באוטומציה אחת ניתן לשלוח ל־{"{{client_phone}}"} ולהוסיף את{" "}
          {"{{form_qa_summary}}"}. כל טופס ינותב ללקוח שנבחר כאן.
        </p>
      </div>

      <div className="flex items-start gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3">
        <Checkbox
          id="create-crm-lead"
          checked={m.createCrmLead}
          onCheckedChange={(checked) => m.setCreateCrmLead(checked === true)}
        />
        <div className="space-y-1">
          <Label htmlFor="create-crm-lead" className="cursor-pointer">
            צור גם רשומת ליד ב-CRM
          </Label>
          <p className="text-xs text-muted-foreground">
            בטלו כדי להפעיל אוטומציה ולשלוח ל־{"{{client_phone}}"} בלי להכניס את
            הליד למערכת. השאלות והתשובות עדיין זמינות ב־
            {"{{form_qa_summary}}"}.
          </p>
        </div>
      </div>
    </>
  );
}
