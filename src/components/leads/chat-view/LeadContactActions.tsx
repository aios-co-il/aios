import { CheckSquare, Mail, Phone, PhoneCall, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import AddTaskForm from "@/components/forms/AddTaskForm";
import type { ChatViewLead } from "./types";

interface LeadContactActionsProps {
  lead: ChatViewLead;
  onCall: () => void;
  onDelete: () => void;
}

/** Call, phone, email, add-task and archive buttons of the open lead. */
export function LeadContactActions({
  lead,
  onCall,
  onDelete,
}: LeadContactActionsProps) {
  return (
    <>
      {lead.phone && (
        <>
          <Button
            variant="outline"
            size="icon"
            className="h-8 w-8 text-green-600 hover:text-green-700 hover:bg-green-50"
            onClick={onCall}
            title="התקשר דרך מרכזיה"
          >
            <PhoneCall className="h-3.5 w-3.5" />
          </Button>
          <Button variant="outline" size="sm" className="h-8 gap-1" asChild>
            <a href={`tel:${lead.phone}`} title="התקשר">
              <Phone className="h-3.5 w-3.5" />
              <span className="hidden md:inline">{lead.phone}</span>
            </a>
          </Button>
        </>
      )}

      {lead.email && (
        <Button variant="outline" size="sm" className="h-8 gap-1" asChild>
          <a href={`mailto:${lead.email}`} title="שלח מייל">
            <Mail className="h-3.5 w-3.5" />
          </a>
        </Button>
      )}

      <AddTaskForm
        leadId={lead.id}
        agencyId={lead.agency_id || undefined}
        triggerButton={
          <Button
            variant="outline"
            size="icon"
            className="h-8 w-8"
            title="הוסף משימה"
          >
            <CheckSquare className="h-4 w-4" />
          </Button>
        }
      />

      <Button
        variant="outline"
        size="icon"
        className="h-8 w-8 text-destructive hover:text-destructive"
        onClick={onDelete}
        title="העבר לארכיון"
      >
        <Trash2 className="h-4 w-4" />
      </Button>
    </>
  );
}
