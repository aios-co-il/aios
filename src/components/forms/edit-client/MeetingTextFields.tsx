import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { MeetingInvites } from "./useMeetingInvites";

/** The subject, location and personal message fields. */
export function MeetingTextFields({
  meeting,
  clientName,
}: {
  meeting: MeetingInvites;
  clientName: string;
}) {
  const { meetingScheduler } = meeting;
  return (
    <>
      <div className="space-y-2">
        <label className="text-sm font-medium">נושא הפגישה</label>
        <Input
          value={meetingScheduler.meetingSubject}
          onChange={(e) => meetingScheduler.setMeetingSubject(e.target.value)}
          placeholder={`פגישה עם ${clientName}`}
        />
      </div>

      <div className="space-y-2">
        <label className="text-sm font-medium">מיקום (אופציונלי)</label>
        <Input
          value={meetingScheduler.meetingLocation}
          onChange={(e) => meetingScheduler.setMeetingLocation(e.target.value)}
          placeholder="Google Meet / משרד / זום"
        />
      </div>

      <div className="space-y-2">
        <label className="text-sm font-medium">הודעה אישית (אופציונלי)</label>
        <Textarea
          value={meetingScheduler.personalMessage}
          onChange={(e) => meetingScheduler.setPersonalMessage(e.target.value)}
          placeholder="הוסף הודעה אישית שתופיע בהזמנה..."
          rows={3}
        />
      </div>
    </>
  );
}
