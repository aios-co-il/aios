import { useEffect, useState } from "react";

import type { TaskAttachment } from "../NotesWithAttachments";
import type { TaskRecurrenceValue } from "../TaskRecurrenceFields";
import { loadTaskIntoForm } from "./loadTaskIntoForm";
import type { TaskDetailTask } from "./taskDetailModel";

/**
 * The editable copy of the task. It reloads from the database each time the
 * task changes or the dialog opens.
 */
export function useTaskDetailForm(
  task: TaskDetailTask | null,
  isActive: boolean,
) {
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [priority, setPriority] = useState(5);
  const [status, setStatus] = useState<"open" | "in_progress" | "done">("open");
  const [dueDate, setDueDate] = useState<Date | undefined>(undefined);
  const [targetDate, setTargetDate] = useState<Date | undefined>(undefined);
  const [recurrence, setRecurrence] = useState<TaskRecurrenceValue>({
    frequency: null,
    weekday: null,
    monthday: null,
    time: null,
  });
  const [clientId, setClientId] = useState("");
  const [leadId, setLeadId] = useState("");
  const [dueTime, setDueTime] = useState<string | null>(null);
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [attachments, setAttachments] = useState<Array<TaskAttachment>>([]);
  // Search states for comboboxes
  const [clientSearch, setClientSearch] = useState("");
  const [campaignerSearch, setCampaignerSearch] = useState("");
  const [leadSearch, setLeadSearch] = useState("");
  const [assignedCampaignerId, setAssignedCampaignerId] = useState("");
  const [selfReminderEnabled, setSelfReminderEnabled] = useState(false);
  const [selfReminderAt, setSelfReminderAt] = useState("");
  const [googleCalendarEventId, setGoogleCalendarEventId] = useState<
    string | null
  >(null);
  const [creatorName, setCreatorName] = useState("");

  const form = {
    title,
    setTitle,
    notes,
    setNotes,
    priority,
    setPriority,
    status,
    setStatus,
    dueDate,
    setDueDate,
    targetDate,
    setTargetDate,
    recurrence,
    setRecurrence,
    clientId,
    setClientId,
    leadId,
    setLeadId,
    dueTime,
    setDueTime,
    durationMinutes,
    setDurationMinutes,
    attachments,
    setAttachments,
    clientSearch,
    setClientSearch,
    campaignerSearch,
    setCampaignerSearch,
    leadSearch,
    setLeadSearch,
    assignedCampaignerId,
    setAssignedCampaignerId,
    selfReminderEnabled,
    setSelfReminderEnabled,
    selfReminderAt,
    setSelfReminderAt,
    googleCalendarEventId,
    setGoogleCalendarEventId,
    creatorName,
    setCreatorName,
  };

  // Reset form when task changes or dialog opens
  useEffect(() => {
    if (task && isActive) {
      void loadTaskIntoForm(task, form);
    }
    // The setters are stable; only the task and the open state reload it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [task, isActive]);

  return form;
}

export type TaskDetailForm = ReturnType<typeof useTaskDetailForm>;
