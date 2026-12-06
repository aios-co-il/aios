import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";

import type { EnrollLead } from "./enrollLeads";

type EnrollLeadListProps = {
  leads: Array<EnrollLead>;
  reachedLeadIds: ReadonlySet<string>;
  selected: ReadonlySet<string>;
  onSelectedChange: (selected: Set<string>) => void;
};

/** The leads that match, each with a tick box; leads the flow already reached are marked. */
export function EnrollLeadList({
  leads,
  reachedLeadIds,
  selected,
  onSelectedChange,
}: EnrollLeadListProps) {
  function toggle(id: string, checked: boolean) {
    const next = new Set(selected);
    if (checked) {
      next.add(id);
    } else {
      next.delete(id);
    }
    onSelectedChange(next);
  }

  if (leads.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        אין לידים שמתאימים לבחירה.
      </p>
    );
  }

  return (
    <ul className="max-h-64 overflow-y-auto rounded-md border divide-y">
      {leads.map((lead) => (
        <li key={lead.id}>
          <label className="flex items-center gap-2 px-3 py-2 text-sm">
            <Checkbox
              checked={selected.has(lead.id)}
              onCheckedChange={(v) => toggle(lead.id, v === true)}
            />
            <span className="flex-1 truncate">
              {lead.contact_name || lead.company_name || lead.phone || "ללא שם"}
            </span>
            {reachedLeadIds.has(lead.id) && (
              <Badge variant="secondary">כבר עבר את הפלואו</Badge>
            )}
          </label>
        </li>
      ))}
    </ul>
  );
}
