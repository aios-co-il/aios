import { useState } from "react";
import { useMeetingScheduler } from "@/hooks/useMeetingScheduler";
import { useTeamMembersForMeeting } from "./useTeamMembersForMeeting";

/** The meeting scheduler, the chosen invitees and the team members to pick from. */
export function useMeetingInvites(tenantId: string | null, open: boolean) {
  const meetingScheduler = useMeetingScheduler(tenantId ?? undefined);
  const [selectedMeetingEmails, setSelectedMeetingEmails] = useState<
    Array<string>
  >([]);
  const [selectedTeamMembers, setSelectedTeamMembers] = useState<Array<string>>(
    [],
  );
  const teamMembersQuery = useTeamMembersForMeeting(tenantId, open);
  return {
    meetingScheduler,
    selectedMeetingEmails,
    setSelectedMeetingEmails,
    selectedTeamMembers,
    setSelectedTeamMembers,
    teamMembers: teamMembersQuery.data ?? [],
    isLoadingTeamMembers: teamMembersQuery.isLoading,
    teamMembersError: teamMembersQuery.error,
  };
}

export type MeetingInvites = ReturnType<typeof useMeetingInvites>;
