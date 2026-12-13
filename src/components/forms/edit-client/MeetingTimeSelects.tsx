import { Clock } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { meetingHasConflict } from "./meetingContacts";
import type { EditClientState } from "./useEditClientDialog";

/** The start and end time pickers and the calendar-clash warning. */
export function MeetingTimeSelects({ s }: { s: EditClientState }) {
  const { meetingScheduler } = s.meeting;
  // Get available time slots from the meeting scheduler hook
  const timeSlots = meetingScheduler.getAvailableTimeSlots();
  const endTimeSlots = meetingScheduler.getAvailableEndTimeSlots();
  const hasConflict = meetingHasConflict(
    meetingScheduler.meetingTime,
    meetingScheduler.meetingEndTime,
    timeSlots,
    endTimeSlots,
  );
  return (
    <>
      <div className="space-y-2">
        <label className="text-sm font-medium flex items-center gap-2">
          <Clock className="h-4 w-4" />
          משעה
        </label>
        <Select
          value={meetingScheduler.meetingTime}
          onValueChange={meetingScheduler.setMeetingTime}
        >
          <SelectTrigger className="w-full text-right rounded-lg border-2 h-11">
            <SelectValue placeholder="בחר שעה" />
          </SelectTrigger>
          <SelectContent className="bg-background z-50 max-h-[200px]">
            {meetingScheduler.isLoadingCalendar ? (
              <SelectItem value="loading" disabled>
                טוען יומן...
              </SelectItem>
            ) : (
              timeSlots.map(({ time, available }) => (
                <SelectItem
                  key={time}
                  value={time}
                  className={!available ? "text-amber-600 font-medium" : ""}
                >
                  {time} {!available && "⚠️ (תפוס ביומן)"}
                </SelectItem>
              ))
            )}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <label className="text-sm font-medium">עד שעה</label>
        <Select
          value={meetingScheduler.meetingEndTime}
          onValueChange={meetingScheduler.setMeetingEndTime}
        >
          <SelectTrigger className="w-full text-right rounded-lg border-2 h-11">
            <SelectValue placeholder="בחר שעת סיום" />
          </SelectTrigger>
          <SelectContent className="bg-background z-50 max-h-[200px]">
            {!meetingScheduler.meetingTime ? (
              <SelectItem value="no-start" disabled>
                בחר קודם שעת התחלה
              </SelectItem>
            ) : meetingScheduler.isLoadingCalendar ? (
              <SelectItem value="loading-end" disabled>
                טוען יומן...
              </SelectItem>
            ) : endTimeSlots.length === 0 ? (
              <SelectItem value="none-end" disabled>
                אין אפשרויות סיום ליום זה
              </SelectItem>
            ) : (
              endTimeSlots.map(({ time, available }) => (
                <SelectItem
                  key={`end-${time}`}
                  value={time}
                  className={!available ? "text-amber-600 font-medium" : ""}
                >
                  {time} {!available && "⚠️ (תפוס ביומן)"}
                </SelectItem>
              ))
            )}
          </SelectContent>
        </Select>
      </div>

      {hasConflict && (
        <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-700 rounded-lg p-3 text-sm text-amber-800 dark:text-amber-200">
          ⚠️ יש לך כבר אירוע ביומן בשעה הזו — הזימון ייקבע במקביל.
        </div>
      )}
    </>
  );
}
