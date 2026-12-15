import type { FormEvent } from "react";
import { describeRecurrence } from "@/lib/taskRecurrence";
import { buildQuickTaskPayload } from "./buildQuickTaskPayload";
import {
  executionLabelFor,
  filterByName,
  targetLabelFor,
} from "./quickTaskLabels";
import type { NamedOption, QuickTaskInputProps } from "./quickTaskTypes";
import { useQuickTaskForm } from "./useQuickTaskForm";

/** The quick-add form's state, what it shows, and its submit. */
export function useQuickTaskInput(props: QuickTaskInputProps) {
  const { clientsList, campaignersList, defaultCampaignerId } = props;
  const form = useQuickTaskForm(defaultCampaignerId);
  const { campaignerId, recurrence } = form;

  const effectiveCampaignerId = campaignerId ?? defaultCampaignerId ?? null;
  const canSetReminder = Boolean(
    defaultCampaignerId && effectiveCampaignerId === defaultCampaignerId,
  );
  const campaignerOptions: Array<NamedOption> | undefined =
    campaignersList?.map((c) => ({ id: c.id, name: c.full_name }));
  const filteredClients = filterByName(
    clientsList,
    form.clientSearch,
    (c) => c.name,
  );
  const filteredCampaigners = filterByName(
    campaignerOptions,
    form.campaignerSearch,
    (c) => c.name,
  );
  // The team list narrows by the campaigner search too, as it always has; its own search filters inside the command list.
  const teamOptions = filteredCampaigners.filter(
    (c) => c.id !== effectiveCampaignerId,
  );

  const assignmentCount = [
    form.clientId,
    form.executionDate,
    form.targetDate,
    recurrence.frequency,
    form.collaboratorIds.length > 0,
    form.reminderEnabled,
    campaignerId && campaignerId !== defaultCampaignerId,
  ].filter(Boolean).length;

  const reminderMissing = form.reminderEnabled && !form.reminderAt;

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = form.title.trim();
    if (!trimmed || reminderMissing) {
      return;
    }
    props.onAddTask(
      buildQuickTaskPayload({
        title: trimmed,
        clientId: form.clientId,
        campaignerId: effectiveCampaignerId,
        collaboratorIds: form.collaboratorIds,
        reminderAt:
          canSetReminder && form.reminderEnabled && form.reminderAt
            ? form.reminderAt
            : null,
        executionDate: form.executionDate,
        executionTime: form.executionTime,
        targetDate: form.targetDate,
        recurrence,
      }),
    );
    form.resetForm();
  }

  return {
    form,
    effectiveCampaignerId,
    canSetReminder,
    filteredClients,
    filteredCampaigners,
    teamOptions,
    selectedClientName: clientsList?.find((c) => c.id === form.clientId)?.name,
    selectedCampaignerName: campaignersList?.find(
      (c) => c.id === effectiveCampaignerId,
    )?.full_name,
    executionLabel: executionLabelFor(form.executionDate, form.executionTime),
    targetLabel: targetLabelFor(form.targetDate),
    recurrenceLabel: describeRecurrence(recurrence),
    assignmentCount,
    reminderMissing,
    handleSubmit,
  };
}

export type QuickTaskInputModel = ReturnType<typeof useQuickTaskInput>;
