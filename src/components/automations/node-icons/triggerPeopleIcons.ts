/** Icons for lead, client and task triggers. */
import {
  UserPlus,
  UserCog,
  ArrowRightLeft,
  StickyNote,
  UserX,
  Building2,
  CheckSquare,
  RefreshCw,
  CheckCircle2,
  UserCheck,
  AlertTriangle,
  CalendarPlus,
} from "lucide-react";
import type { NodeIconConfig } from "./types";

export const TRIGGER_PEOPLE_ICONS: Record<string, NodeIconConfig> = {
  // ── Triggers: Leads ──────────────────────────────────────────────────────
  lead_created: {
    icon: UserPlus,
    color: "#16a34a",
    bgColor: "rgba(22,163,74,0.12)",
    borderColor: "rgba(22,163,74,0.35)",
    category: "trigger_lead",
  },
  lead_updated: {
    icon: UserCog,
    color: "#2563eb",
    bgColor: "rgba(37,99,235,0.12)",
    borderColor: "rgba(37,99,235,0.35)",
    category: "trigger_lead",
  },
  lead_status_changed: {
    icon: ArrowRightLeft,
    color: "#2563eb",
    bgColor: "rgba(37,99,235,0.12)",
    borderColor: "rgba(37,99,235,0.35)",
    category: "trigger_lead",
  },
  lead_note_added: {
    icon: StickyNote,
    color: "#ca8a04",
    bgColor: "rgba(202,138,4,0.12)",
    borderColor: "rgba(202,138,4,0.35)",
    category: "trigger_lead",
  },
  lead_inactive_days: {
    icon: UserX,
    color: "#64748b",
    bgColor: "rgba(100,116,139,0.12)",
    borderColor: "rgba(100,116,139,0.35)",
    category: "trigger_lead",
  },

  // ── Triggers: Clients ────────────────────────────────────────────────────
  client_created: {
    icon: Building2,
    color: "#16a34a",
    bgColor: "rgba(22,163,74,0.12)",
    borderColor: "rgba(22,163,74,0.35)",
    category: "trigger_client",
  },
  client_status_changed: {
    icon: ArrowRightLeft,
    color: "#2563eb",
    bgColor: "rgba(37,99,235,0.12)",
    borderColor: "rgba(37,99,235,0.35)",
    category: "trigger_client",
  },
  client_note_added: {
    icon: StickyNote,
    color: "#ca8a04",
    bgColor: "rgba(202,138,4,0.12)",
    borderColor: "rgba(202,138,4,0.35)",
    category: "trigger_client",
  },
  onboarding_status_changed: {
    icon: UserCheck,
    color: "#7c3aed",
    bgColor: "rgba(124,58,237,0.12)",
    borderColor: "rgba(124,58,237,0.35)",
    category: "trigger_client",
  },

  // ── Triggers: Tasks ──────────────────────────────────────────────────────
  task_created: {
    icon: CheckSquare,
    color: "#2563eb",
    bgColor: "rgba(37,99,235,0.12)",
    borderColor: "rgba(37,99,235,0.35)",
    category: "trigger_task",
  },
  task_status_changed: {
    icon: RefreshCw,
    color: "#2563eb",
    bgColor: "rgba(37,99,235,0.12)",
    borderColor: "rgba(37,99,235,0.35)",
    category: "trigger_task",
  },
  task_completed: {
    icon: CheckCircle2,
    color: "#16a34a",
    bgColor: "rgba(22,163,74,0.12)",
    borderColor: "rgba(22,163,74,0.35)",
    category: "trigger_task",
  },
  task_assigned: {
    icon: UserCheck,
    color: "#7c3aed",
    bgColor: "rgba(124,58,237,0.12)",
    borderColor: "rgba(124,58,237,0.35)",
    category: "trigger_task",
  },
  task_collaborator_added: {
    icon: UserPlus,
    color: "#7c3aed",
    bgColor: "rgba(124,58,237,0.12)",
    borderColor: "rgba(124,58,237,0.35)",
    category: "trigger_task",
  },
  task_update_added: {
    icon: StickyNote,
    color: "#2563eb",
    bgColor: "rgba(37,99,235,0.12)",
    borderColor: "rgba(37,99,235,0.35)",
    category: "trigger_task",
  },
  task_overdue: {
    icon: AlertTriangle,
    color: "#dc2626",
    bgColor: "rgba(220,38,38,0.12)",
    borderColor: "rgba(220,38,38,0.35)",
    category: "trigger_task",
  },
  task_calendar_created: {
    icon: CalendarPlus,
    color: "#2563eb",
    bgColor: "rgba(37,99,235,0.12)",
    borderColor: "rgba(37,99,235,0.35)",
    category: "trigger_task",
  },
};
