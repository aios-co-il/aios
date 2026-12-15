import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { InviteForm } from "./useInviteForm";
import type { TeamOption } from "./userListTypes";

/**
 * The team cards a new member is linked to. Campaigners and sales people get
 * their own card by email, so they only see a note about it.
 */
export function InviteTeamLinkFields({
  form,
  campaigners,
  salesPeople,
}: {
  form: InviteForm;
  campaigners: Array<TeamOption>;
  salesPeople: Array<TeamOption>;
}) {
  const getsOwnCard =
    form.role === "campaigner" || form.role === "sales_person";

  return (
    <>
      {!getsOwnCard && (
        <div>
          <Label htmlFor="campaigner">איש צוות (אופציונלי)</Label>
          <TeamCardSelect
            value={form.campaignerId}
            onChange={form.setCampaignerId}
            options={campaigners}
            placeholder="בחר קמפיינר"
          />
          <p className="text-xs text-muted-foreground mt-1">
            בלי בחירה ידנית, משתמש חדש משויך לכרטיס שכבר נושא את האימייל שלו, או
            שנוצרת לו רשומה במודול אנשי צוות. שיוך ידני לאיש צוות קיים גובר.
          </p>
        </div>
      )}

      {getsOwnCard && (
        <div className="md:col-span-2 p-3 border rounded-md bg-muted/40">
          <p className="text-sm text-muted-foreground">
            {form.role === "campaigner"
              ? "אם כבר יש איש צוות עם האימייל הזה, המשתמש משויך אליו. אם אין, תיווצר רשומה חדשה במודול אנשי צוות."
              : "אם כבר יש איש מכירות עם האימייל הזה, המשתמש משויך אליו. אם אין, תיווצר רשומה חדשה."}
          </p>
        </div>
      )}

      {form.role !== "sales_person" && (
        <div>
          <Label htmlFor="sales-person">איש מכירות משויך (אופציונלי)</Label>
          <TeamCardSelect
            value={form.salesPersonId}
            onChange={form.setSalesPersonId}
            options={salesPeople}
            placeholder="בחר איש מכירות"
          />
        </div>
      )}
    </>
  );
}

/** Picks one team card, or none ("" when unlinked). */
function TeamCardSelect({
  value,
  onChange,
  options,
  placeholder,
}: {
  value: string;
  onChange: (next: string) => void;
  options: Array<TeamOption>;
  placeholder: string;
}) {
  return (
    <Select
      value={value || "none"}
      onValueChange={(next) => onChange(next === "none" ? "" : next)}
    >
      <SelectTrigger>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="none">ללא שיוך</SelectItem>
        {options.map((option) => (
          <SelectItem key={option.id} value={option.id}>
            {option.full_name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
