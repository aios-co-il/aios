import type { RecurrenceFrequency } from "@/lib/taskRecurrence";

export interface QuickTaskPayload {
  title: string;
  clientId?: string | null;
  campaignerId?: string | null;
  collaboratorIds?: Array<string>;
  selfReminderAt?: string | null;
  /** When to perform / show on calendar (תאריך ביצוע) */
  executionDate?: string | null;
  executionTime?: string | null;
  /** Deadline to complete by (תאריך יעד) */
  targetDate?: string | null;
  recurrenceFrequency?: RecurrenceFrequency | null;
  recurrenceWeekday?: number | null;
  recurrenceMonthday?: number | null;
}

export interface QuickTaskInputProps {
  onAddTask: (payload: QuickTaskPayload) => void;
  disabled?: boolean;
  clientsList?: Array<{ id: string; name: string }>;
  campaignersList?: Array<{ id: string; full_name: string }>;
  defaultCampaignerId?: string | null;
}

export type LinksPanel =
  | "menu"
  | "client"
  | "campaigner"
  | "execution"
  | "target"
  | "recurrence"
  | "team";

export interface NamedOption {
  id: string;
  name: string;
}
