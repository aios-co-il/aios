import { useMemo } from "react";

import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useIsMobile } from "@/hooks/use-mobile";
import { useTenantMemberNames } from "@/hooks/useTenantMemberNames";
import { useUserRole } from "@/hooks/useUserRole";

import { filterByName, type TaskDetailTask } from "./taskDetailModel";
import { useAddTaskUpdate } from "./useAddTaskUpdate";
import { useSaveTask } from "./useSaveTask";
import { useTaskDetailForm } from "./useTaskDetailForm";
import { useTaskDetailLookups } from "./useTaskDetailLookups";
import { useTaskPeopleMutations } from "./useTaskPeopleMutations";
import { useTaskRecurrence } from "./useTaskRecurrence";

interface TaskDetailOptions {
  task: TaskDetailTask | null;
  isActive: boolean;
  isPanel: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Everything the task detail reads and writes. */
export function useTaskDetail({
  task,
  isActive,
  isPanel,
  onOpenChange,
}: TaskDetailOptions) {
  const isMobile = useIsMobile();
  const { tenantId } = useCurrentTenant();
  const { data: memberNames } = useTenantMemberNames(tenantId);
  const { user } = useCurrentUser();
  const { campaignerId: userCampaignerId } = useUserRole();
  const form = useTaskDetailForm(task, isActive);
  const lookups = useTaskDetailLookups(
    tenantId,
    task?.id,
    form.leadId,
    isActive,
  );
  const { clients, leads, campaigners } = lookups;
  const {
    clientSearch,
    campaignerSearch,
    leadSearch,
    clientId,
    leadId,
    assignedCampaignerId,
  } = form;

  const filteredClients = useMemo(
    () => filterByName(clients, clientSearch, (c) => c.name),
    [clients, clientSearch],
  );
  const filteredCampaigners = useMemo(
    () => filterByName(campaigners, campaignerSearch, (c) => c.full_name),
    [campaigners, campaignerSearch],
  );
  const filteredLeads = useMemo(
    () => filterByName(leads, leadSearch, (l) => l.company_name),
    [leads, leadSearch],
  );
  const selectedClientName = useMemo(
    () => (clientId ? clients?.find((c) => c.id === clientId)?.name || "" : ""),
    [clients, clientId],
  );
  const assignedCampaignerName = useMemo(
    () =>
      assignedCampaignerId
        ? campaigners?.find((c) => c.id === assignedCampaignerId)?.full_name ||
          ""
        : "",
    [campaigners, assignedCampaignerId],
  );
  const selectedLeadName = useMemo(
    () =>
      leadId ? leads?.find((l) => l.id === leadId)?.company_name || "" : "",
    [leads, leadId],
  );

  const saveTask = useSaveTask({
    task,
    form,
    tenantId,
    userCampaignerId,
    onSaved: () => {
      if (!isPanel) {
        onOpenChange(false);
      }
    },
  });
  const people = useTaskPeopleMutations({
    task,
    tenantId,
    userId: user?.id,
    userCampaignerId,
  });
  const handleRecurrenceChange = useTaskRecurrence(task, tenantId, form);
  const composer = useAddTaskUpdate(task?.id, tenantId, user?.id);

  return {
    isMobile,
    isPanel,
    tenantId,
    memberNames,
    userCampaignerId,
    form,
    ...lookups,
    filteredClients,
    filteredCampaigners,
    filteredLeads,
    selectedClientName,
    assignedCampaignerName,
    selectedLeadName,
    saveTask,
    ...people,
    handleRecurrenceChange,
    ...composer,
    handleAssignedCampaignerChange: (campaignerId: string | null) => {
      form.setAssignedCampaignerId(campaignerId || "");
      form.setCampaignerSearch("");
      people.persistAssignedCampaigner.mutate(campaignerId);
    },
  };
}

export type TaskDetailState = ReturnType<typeof useTaskDetail>;
