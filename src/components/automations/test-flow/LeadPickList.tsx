import { Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { leadDisplayName } from "./leadNotes";
import type { TestLead } from "./types";

interface LeadPickListProps {
  loading: boolean;
  leads: Array<TestLead>;
  selectedIds: Set<string>;
  onToggle: (id: string) => void;
  showFormBadge: boolean;
}

/** One checkbox row for a lead: name, source, contact, phone and date. */
function LeadPickRow({
  lead,
  checked,
  onToggle,
  showFormBadge,
}: {
  lead: TestLead;
  checked: boolean;
  onToggle: () => void;
  showFormBadge: boolean;
}) {
  return (
    <label className="flex items-center gap-3 px-3 py-2.5 hover:bg-muted/50 cursor-pointer transition-colors">
      <Checkbox checked={checked} onCheckedChange={onToggle} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium truncate">
            {leadDisplayName(lead)}
          </span>
          {lead.source && (
            <Badge variant="outline" className="text-[10px] shrink-0">
              {lead.source}
            </Badge>
          )}
          {showFormBadge && (
            <Badge variant="secondary" className="text-[10px] shrink-0">
              טופס FB
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5">
          {lead.contact_name && <span>{lead.contact_name}</span>}
          {lead.phone && <span dir="ltr">{lead.phone}</span>}
          <span>{new Date(lead.created_at).toLocaleDateString("he-IL")}</span>
        </div>
      </div>
    </label>
  );
}

/** The leads to pick from, or a spinner / empty note. */
export function LeadPickList(props: LeadPickListProps) {
  return (
    <div className="rounded-lg border">
      <ScrollArea className="max-h-[280px]">
        {props.loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : props.leads.length === 0 ? (
          <div className="text-center py-8 text-sm text-muted-foreground">
            לא נמצאו לידים בטווח הנבחר
          </div>
        ) : (
          <div className="divide-y">
            {props.leads.map((lead) => (
              <LeadPickRow
                key={lead.id}
                lead={lead}
                checked={props.selectedIds.has(lead.id)}
                onToggle={() => props.onToggle(lead.id)}
                showFormBadge={props.showFormBadge}
              />
            ))}
          </div>
        )}
      </ScrollArea>
    </div>
  );
}
