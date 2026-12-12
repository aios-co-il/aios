import { Users } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import type { EditClientState } from "./useEditClientDialog";

/** The client contacts to send the invitation to. */
export function MeetingAttendees({ s }: { s: EditClientState }) {
  const { allContactEmails } = s;
  const { selectedMeetingEmails, setSelectedMeetingEmails } = s.meeting;
  return (
    <div className="space-y-2">
      <label className="text-sm font-medium flex items-center gap-2">
        <Users className="h-4 w-4" />
        שלח זימון ל:
      </label>
      <div className="space-y-1.5">
        {allContactEmails.map((contact, idx) => (
          <label
            key={contact.email || `contact-${idx}`}
            className={`flex items-center gap-2 p-2 rounded-md bg-muted/50 text-sm ${contact.email ? "cursor-pointer" : "opacity-60"}`}
          >
            <Checkbox
              checked={
                contact.email
                  ? selectedMeetingEmails.includes(contact.email)
                  : false
              }
              disabled={!contact.email}
              onCheckedChange={(checked) => {
                const email = contact.email;
                if (!email) {
                  return;
                }
                setSelectedMeetingEmails((prev) =>
                  checked ? [...prev, email] : prev.filter((e) => e !== email),
                );
              }}
            />
            <span className="font-medium">{contact.name}</span>
            <span className="text-muted-foreground">({contact.source})</span>
            <span className="text-muted-foreground mr-auto">
              {contact.email || "ללא אימייל"}
            </span>
          </label>
        ))}
      </div>
    </div>
  );
}
