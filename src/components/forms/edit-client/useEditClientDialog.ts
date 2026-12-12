import { useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { useCustomFieldLabels } from "@/hooks/useCustomFieldLabels";
import { useAgencies } from "@/hooks/useEntityLists";
import { useFolderLinksAndAttachments } from "@/hooks/useFolderLinksAndAttachments";
import { useTerminology } from "@/hooks/useTerminology";
import { buildMeetingContacts } from "./meetingContacts";
import type { EditClientDialogProps } from "./types";
import { useCampaignerAssignments } from "./useCampaignerAssignments";
import { useClientContacts } from "./useClientContacts";
import { useClientFinance } from "./useClientFinance";
import { useClientForm } from "./useClientForm";
import { useMeetingInvites } from "./useMeetingInvites";
import { useSaveClient } from "./useSaveClient";

/** Everything the edit-client dialog reads, shows and does. */
export function useEditClientDialog(props: EditClientDialogProps) {
  const { client, open, onOpenChange, financeExpenseMonth } = props;
  const queryClient = useQueryClient();
  const { tenantId } = useCurrentTenant();
  const { getFieldLabel } = useCustomFieldLabels("client");
  const { t } = useTerminology();

  // Shared hooks
  const files = useFolderLinksAndAttachments(client);
  const meeting = useMeetingInvites(tenantId, open);
  const contacts = useClientContacts(client, tenantId, open);
  const { clientContacts } = contacts;
  // Get all contacts for meeting invitations (with or without email)
  const allContactEmails = useMemo(
    () => buildMeetingContacts(client, clientContacts),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- same inputs as before the split
    [client.email, client.contact_name, client.name, clientContacts],
  );
  const { data: agencies } = useAgencies();
  const campaigners = useCampaignerAssignments(client.id, tenantId);
  const { form, dirtyFields } = useClientForm(client);
  const finance = useClientFinance(
    client,
    tenantId,
    open,
    financeExpenseMonth,
    form,
  );
  const mutation = useSaveClient({
    client,
    tenantId,
    folderLinks: files.folderLinks,
    attachments: files.attachments,
    dirtyFields,
    canEditFinance: finance.canEditFinance,
    onOpenChange,
  });

  /** Schedules the meeting with the client details and the chosen invitees. */
  async function handleScheduleMeeting() {
    await meeting.meetingScheduler.scheduleMeeting({
      contactName: client.name,
      contactEmail: client.email,
      contactId: client.id,
      contactType: "client",
      additionalEmails: [
        ...meeting.selectedMeetingEmails,
        ...meeting.selectedTeamMembers,
      ],
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["clients", tenantId] });
        meeting.setSelectedMeetingEmails([]);
        meeting.setSelectedTeamMembers([]);
      },
    });
  }

  return {
    tenantId,
    getFieldLabel,
    t,
    files,
    meeting,
    allContactEmails,
    contacts,
    agencies,
    campaigners,
    form,
    finance,
    mutation,
    handleScheduleMeeting,
  };
}

export type EditClientState = ReturnType<typeof useEditClientDialog>;
