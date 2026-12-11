import type { PulseCampaignerMissingPhone } from "./plan-types.ts";

/** Message David reviews before a scoped digest goes to a campaigner / manager. */
export function buildPulsePreviewMessage(
  recipientName: string,
  digest: string,
): string {
  return [
    `*תצוגה מקדימה — בדיקת דופק ל${recipientName}*`,
    "לפני שליחה:",
    "",
    digest,
  ].join("\n");
}

/** Alert the tenant pulse manager (Felix on DMM) to add missing campaigner phones. */
export function buildPulseMissingPhoneAlert(
  campaigners: Array<PulseCampaignerMissingPhone>,
  options?: { tenantLabel?: string | null },
): string {
  if (!campaigners.length) {
    return "";
  }
  const tenantLine = options?.tenantLabel ? `\n_${options.tenantLabel}_` : "";
  return [
    "*בדיקת דופק — חסר טלפון WhatsApp לקמפיינר*",
    "לא ניתן לשלוח דופק scoped. הוסף/עדכן מספר בכרטיס הקמפיינר:",
    "",
    ...campaigners.map((c) => `• ${c.name} (${c.clientCount} לקוחות בדופק)`),
    tenantLine,
    "",
    "AIOS → צוות → קמפיינרים",
  ]
    .filter((line) => line !== "")
    .join("\n");
}
