import {
  CLIENT_STATUS_META,
  type ClientStatus,
} from "@/components/clients/clientStatusMeta";
import type { ClientAssignment } from "./useCampaignerProfile";

const STATUS_BADGE_CLASS: Record<ClientStatus, string> = {
  active: "bg-success/10 text-success border-success/20",
  onboarding: "bg-blue-500/10 text-blue-600 border-blue-500/20",
  paused: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20",
  ended: "bg-muted text-muted-foreground border-border",
};

/** Assignments whose client is active or being onboarded. */
export function currentAssignments(
  assignments: Array<ClientAssignment> | undefined,
): Array<ClientAssignment> {
  return (assignments ?? []).filter(
    (a) => a.clients?.status === "active" || a.clients?.status === "onboarding",
  );
}

/** The campaigner's pay summed over current assignments. */
export function totalPayment(assignments: Array<ClientAssignment>): number {
  return assignments.reduce(
    (sum, a) => sum + Number(a.campaigner_payment || 0),
    0,
  );
}

/** Badge classes for a client status; none for an unknown one. */
export function statusBadgeClass(status: string): string {
  return isClientStatus(status) ? STATUS_BADGE_CLASS[status] : "";
}

/** The Hebrew label of a client status, or the raw value when unknown. */
export function statusLabel(status: string): string {
  return isClientStatus(status) ? CLIENT_STATUS_META[status].label : status;
}

/** Statuses the client lifecycle defines. */
function isClientStatus(status: string): status is ClientStatus {
  return Object.prototype.hasOwnProperty.call(STATUS_BADGE_CLASS, status);
}
