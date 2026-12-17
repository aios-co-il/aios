/** Is Active Client Status. */
export function isActiveClientStatus(status: string | null | undefined) {
  return status === "active" || status === "onboarding";
}
