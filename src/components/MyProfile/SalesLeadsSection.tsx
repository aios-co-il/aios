import { Mail, Phone } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ExpandToggle } from "./ExpandToggle";
import type { SalesLead } from "./useSalesPersonProfile";

type Props = {
  leads: Array<SalesLead> | undefined;
  isOpen: boolean;
  onToggle: () => void;
};

/** A sales person's leads, opened on demand. */
export function SalesLeadsSection({ leads, isOpen, onToggle }: Props) {
  return (
    <div className="space-y-3">
      <ExpandToggle
        title={`לידים שלי (${leads?.length || 0})`}
        isOpen={isOpen}
        onToggle={onToggle}
      />
      {isOpen && leads && leads.length > 0 && (
        <div className="space-y-3">
          {leads.map((lead) => (
            <LeadCard key={lead.id} lead={lead} />
          ))}
        </div>
      )}
      {isOpen && (!leads || leads.length === 0) && (
        <p className="text-sm text-muted-foreground">אין לידים משויכים</p>
      )}
    </div>
  );
}

/** One lead with its status, agency and contact details. */
function LeadCard({ lead }: { lead: SalesLead }) {
  return (
    <Card className="bg-muted/30">
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 space-y-2">
            <div className="flex items-center gap-2">
              <h4 className="font-medium">{lead.company_name}</h4>
              <Badge>{lead.status}</Badge>
            </div>
            {lead.agencies && (
              <p className="text-sm text-muted-foreground">
                {lead.agencies.name}
              </p>
            )}
            {lead.contact_name && (
              <p className="text-sm">
                <span className="text-muted-foreground">איש קשר: </span>
                {lead.contact_name}
              </p>
            )}
            {lead.email && (
              <p className="text-sm">
                <Mail className="h-3 w-3 inline ml-1" />
                {lead.email}
              </p>
            )}
            {lead.phone && (
              <p className="text-sm" dir="ltr">
                <Phone className="h-3 w-3 inline ml-1" />
                {lead.phone}
              </p>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
