/** Whether a CRM client belongs in the active status filter. */
export function isActiveClientStatus(status: string | null | undefined) {
  return status === "active" || status === "onboarding";
}
