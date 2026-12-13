import { format } from "date-fns";
import { he } from "date-fns/locale";
import { Calendar as CalendarIcon, CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { EditClientState } from "./useEditClientDialog";

/** The chosen time and the schedule button. */
export function MeetingSubmit({ s }: { s: EditClientState }) {
  const { handleScheduleMeeting } = s;
  const { meetingScheduler, selectedMeetingEmails, selectedTeamMembers } =
    s.meeting;
  return (
    <>
      {meetingScheduler.meetingDate && (
        <Card className="p-4 bg-primary/5 border-primary/20">
          <div className="flex items-center gap-2 text-sm">
            <CheckCircle2 className="h-4 w-4 text-primary" />
            <span className="font-medium">
              {format(meetingScheduler.meetingDate, "EEEE, d בMMMM yyyy", {
                locale: he,
              })}{" "}
              {meetingScheduler.meetingTime} - {meetingScheduler.meetingEndTime}
            </span>
          </div>
        </Card>
      )}

      <Button
        onClick={handleScheduleMeeting}
        disabled={
          !meetingScheduler.meetingDate ||
          !meetingScheduler.meetingTime ||
          !meetingScheduler.meetingEndTime ||
          meetingScheduler.isSchedulingMeeting
        }
        className="w-full"
      >
        {meetingScheduler.isSchedulingMeeting ? (
          <>
            <Loader2 className="ml-2 h-4 w-4 animate-spin" />
            קובע פגישה...
          </>
        ) : (
          <>
            <CalendarIcon className="ml-2 h-4 w-4" />
            {(() => {
              const totalInvitees =
                selectedMeetingEmails.length + selectedTeamMembers.length;
              return totalInvitees > 0
                ? `קבע פגישה ושלח זימון ל-${totalInvitees} משתתפים`
                : "קבע פגישה";
            })()}
          </>
        )}
      </Button>
    </>
  );
}
