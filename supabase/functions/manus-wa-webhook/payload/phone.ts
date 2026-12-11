// Last 9 digits — matches existing lead/client matching policy
/** The phone's last nine digits. */
export function normalizePhone(p: string): string {
  return (p || "").replace(/\D/g, "").slice(-9);
}
