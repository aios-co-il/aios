import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { LeadImportModel } from "./useLeadImport";

/** The default agency and sales person every imported lead gets. */
export function MappingDefaults({ m }: { m: LeadImportModel }) {
  const {
    defaultAgencyId,
    setDefaultAgencyId,
    agencies,
    defaultSalesPersonId,
    setDefaultSalesPersonId,
    salesPeople,
  } = m;
  return (
    <div className="grid grid-cols-2 gap-4 mb-4">
      <div className="space-y-2">
        <Label>סוכנות ברירת מחדל (אופציונלי)</Label>
        <Select value={defaultAgencyId} onValueChange={setDefaultAgencyId}>
          <SelectTrigger>
            <SelectValue placeholder="ללא סוכנות (תחת הארגון בלבד)" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">ללא סוכנות (תחת הארגון בלבד)</SelectItem>
            {agencies.map((agency) => (
              <SelectItem key={agency.id} value={agency.id}>
                {agency.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label>איש מכירות ברירת מחדל</Label>
        <Select
          value={defaultSalesPersonId}
          onValueChange={setDefaultSalesPersonId}
          disabled={!defaultAgencyId || defaultAgencyId === "none"}
        >
          <SelectTrigger>
            <SelectValue
              placeholder={
                defaultAgencyId && defaultAgencyId !== "none"
                  ? "בחר איש מכירות"
                  : "בחר סוכנות קודם"
              }
            />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">ללא</SelectItem>
            {salesPeople.map((sp) => (
              <SelectItem key={sp.id} value={sp.id}>
                {sp.full_name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
