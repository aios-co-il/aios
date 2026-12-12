/* eslint-disable @typescript-eslint/no-explicit-any -- rows come untyped from several lists */
import { UserPlus } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import type { MeetingInvites } from "./useMeetingInvites";

/** The team members to invite to the meeting. */
export function MeetingTeamMembers({ meeting }: { meeting: MeetingInvites }) {
  const {
    teamMembers,
    isLoadingTeamMembers,
    teamMembersError,
    selectedTeamMembers,
    setSelectedTeamMembers,
  } = meeting;
  return (
    <div className="space-y-2">
      <label className="text-sm font-medium flex items-center gap-2">
        <UserPlus className="h-4 w-4" />
        הזמן משתמשים מהמערכת:
      </label>
      {isLoadingTeamMembers ? (
        <p className="text-sm text-muted-foreground">טוען משתמשי צוות...</p>
      ) : teamMembersError ? (
        <p className="text-sm text-destructive">
          {teamMembersError instanceof Error
            ? teamMembersError.message
            : "שגיאה בטעינת משתמשי צוות"}
        </p>
      ) : teamMembers.length > 0 ? (
        <div className="space-y-1.5 max-h-[150px] overflow-y-auto">
          {teamMembers.map((member: any) => (
            <label
              key={member.id}
              className="flex items-center gap-2 p-2 rounded-md bg-muted/50 cursor-pointer text-sm"
            >
              <Checkbox
                checked={selectedTeamMembers.includes(member.email)}
                onCheckedChange={(checked) => {
                  setSelectedTeamMembers((prev) =>
                    checked
                      ? [...prev, member.email]
                      : prev.filter((e) => e !== member.email),
                  );
                }}
              />
              <span className="font-medium">{member.full_name}</span>
              <span className="text-muted-foreground mr-auto">
                {member.email}
              </span>
            </label>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          לא נמצאו משתמשים עם אימייל
        </p>
      )}
    </div>
  );
}
