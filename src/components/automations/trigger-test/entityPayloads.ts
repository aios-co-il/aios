/** Sample trigger data for lead, client, task and meeting triggers. */
import type { TestPayload } from "./types";

function leadPayload(): TestPayload {
  return {
    contact_name: "ישראל ישראלי",
    phone: "0501234567",
    email: "test@example.com",
    source: "facebook",
    status: "new",
    notes: "",
  };
}

function clientPayload(): TestPayload {
  return {
    contact_name: "לקוח לדוגמה",
    phone: "0521234567",
    email: "client@example.com",
    status: "active",
  };
}

function taskPayload(): TestPayload {
  return {
    title: "משימה לדוגמה",
    description: "תיאור המשימה",
    status: "pending",
    assigned_to: "",
  };
}

function meetingPayload(): TestPayload {
  return {
    title: "פגישה לדוגמה",
    meeting_date: new Date().toISOString().split("T")[0],
    meeting_time: "10:00",
    location: "משרד",
    contact_name: "ישראל ישראלי",
    phone: "0501234567",
  };
}

export const ENTITY_PAYLOADS: Record<string, () => TestPayload> = {
  lead_created: leadPayload,
  lead_updated: leadPayload,
  lead_status_changed: leadPayload,
  lead_note_added: leadPayload,
  lead_inactive_days: leadPayload,
  client_created: clientPayload,
  client_status_changed: clientPayload,
  client_note_added: clientPayload,
  task_created: taskPayload,
  task_status_changed: taskPayload,
  task_completed: taskPayload,
  task_assigned: taskPayload,
  task_collaborator_added: taskPayload,
  task_update_added: taskPayload,
  task_overdue: taskPayload,
  meeting_created: meetingPayload,
  meeting_updated: meetingPayload,
  meeting_cancelled: meetingPayload,
};
