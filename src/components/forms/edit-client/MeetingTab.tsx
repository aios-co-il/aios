import { he } from "date-fns/locale";
import { Calendar as CalendarIcon } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import { Card } from "@/components/ui/card";
import { MeetingAttendees } from "./MeetingAttendees";
import { MeetingSubmit } from "./MeetingSubmit";
import { MeetingTeamMembers } from "./MeetingTeamMembers";
import { MeetingTextFields } from "./MeetingTextFields";
import { MeetingTimeSelects } from "./MeetingTimeSelects";
import type { EditClientState } from "./useEditClientDialog";

/** The meeting tab: the date picker and the meeting details. */
export function MeetingTab({
  s,
  clientName,
}: {
  s: EditClientState;
  clientName: string;
}) {
  const { meetingScheduler } = s.meeting;
  return (
    <div className="space-y-4">
      <h4 className="text-sm font-medium flex items-center gap-2">
        <CalendarIcon className="h-4 w-4" />
        קביעת פגישה עם לקוח
      </h4>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Calendar Side */}
        <div className="space-y-3">
          <label className="text-sm font-medium">בחר תאריך</label>
          <Card className="p-2">
            <Calendar
              mode="single"
              selected={meetingScheduler.meetingDate}
              onSelect={meetingScheduler.handleDateSelect}
              disabled={(date) => date < new Date()}
              className="pointer-events-auto"
              locale={he}
            />
          </Card>
        </div>

        {/* Details Side */}
        <div className="space-y-4">
          <MeetingTimeSelects s={s} />

          <MeetingTextFields meeting={s.meeting} clientName={clientName} />

          {s.allContactEmails.length > 0 && <MeetingAttendees s={s} />}

          <MeetingTeamMembers meeting={s.meeting} />

          <MeetingSubmit s={s} />
        </div>
      </div>
    </div>
  );
}
