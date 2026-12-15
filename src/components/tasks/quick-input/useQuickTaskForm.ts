import { useState } from "react";
import type { TaskRecurrenceValue } from "../TaskRecurrenceFields";
import type { LinksPanel } from "./quickTaskTypes";

const NO_RECURRENCE: TaskRecurrenceValue = {
  frequency: null,
  weekday: null,
  monthday: null,
  time: null,
};

/** Every field of the quick-add form, and a reset back to empty. */
export function useQuickTaskForm(
  defaultCampaignerId: string | null | undefined,
) {
  const [title, setTitle] = useState("");
  const [clientId, setClientId] = useState<string | null>(null);
  const [campaignerId, setCampaignerId] = useState<string | null>(
    defaultCampaignerId ?? null,
  );
  const [clientOpen, setClientOpen] = useState(false);
  const [campaignerOpen, setCampaignerOpen] = useState(false);
  const [clientSearch, setClientSearch] = useState("");
  const [campaignerSearch, setCampaignerSearch] = useState("");
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderAt, setReminderAt] = useState("");
  const [executionDate, setExecutionDate] = useState<Date | undefined>(
    undefined,
  );
  const [executionTime, setExecutionTime] = useState<string | null>(null);
  const [targetDate, setTargetDate] = useState<Date | undefined>(undefined);
  const [recurrence, setRecurrence] =
    useState<TaskRecurrenceValue>(NO_RECURRENCE);
  const [collaboratorIds, setCollaboratorIds] = useState<Array<string>>([]);
  const [teamSearch, setTeamSearch] = useState("");
  const [executionOpen, setExecutionOpen] = useState(false);
  const [targetOpen, setTargetOpen] = useState(false);
  const [linksOpen, setLinksOpen] = useState(false);
  const [linksPanel, setLinksPanel] = useState<LinksPanel>("menu");

  function resetForm() {
    setTitle("");
    setClientId(null);
    setCampaignerId(defaultCampaignerId ?? null);
    setReminderEnabled(false);
    setReminderAt("");
    setClientSearch("");
    setCampaignerSearch("");
    setTeamSearch("");
    setExecutionDate(undefined);
    setExecutionTime(null);
    setTargetDate(undefined);
    setRecurrence(NO_RECURRENCE);
    setCollaboratorIds([]);
    setLinksOpen(false);
    setLinksPanel("menu");
  }

  function toggleCollaborator(id: string) {
    setCollaboratorIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  return {
    title,
    setTitle,
    clientId,
    setClientId,
    campaignerId,
    setCampaignerId,
    clientOpen,
    setClientOpen,
    campaignerOpen,
    setCampaignerOpen,
    clientSearch,
    setClientSearch,
    campaignerSearch,
    setCampaignerSearch,
    reminderEnabled,
    setReminderEnabled,
    reminderAt,
    setReminderAt,
    executionDate,
    setExecutionDate,
    executionTime,
    setExecutionTime,
    targetDate,
    setTargetDate,
    recurrence,
    setRecurrence,
    collaboratorIds,
    toggleCollaborator,
    teamSearch,
    setTeamSearch,
    executionOpen,
    setExecutionOpen,
    targetOpen,
    setTargetOpen,
    linksOpen,
    setLinksOpen,
    linksPanel,
    setLinksPanel,
    resetForm,
  };
}

export type QuickTaskForm = ReturnType<typeof useQuickTaskForm>;
