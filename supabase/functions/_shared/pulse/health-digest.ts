/** Absolute tenant pulse-dashboard URL (must include `/t/` for App routing). */
export function buildPulseDashboardAbsoluteUrl(
  tenantSlug: string,
  origin = "https://aios.co.il",
  agencyId?: string | null,
): string {
  const base = `${origin.replace(/\/$/, "")}/t/${tenantSlug}/dmm-dashboard`;
  if (agencyId && agencyId !== "all") {
    return `${base}?agency=${encodeURIComponent(agencyId)}`;
  }
  return base;
}

/**
 * Short WhatsApp health digest: counts + dashboard link only.
 * Never lists per-client sync/account issues on WhatsApp.
 */
export function buildHealthWhatsAppDigest(input: {
  activeConnections: number;
  systemChecks: number;
  okChecks: number;
  issueCount: number;
  dashboardUrl: string;
}): string {
  const lines = [
    "🩺 *בדיקת תקינות מערכות וקמפיינים*",
    `נבדקו ${input.activeConnections} חיבורי קמפיינים פעילים ו-${input.systemChecks} שירותי מערכת.`,
  ];
  if (input.issueCount === 0) {
    lines.push(
      `🟢 הכול תקין — ${input.activeConnections} חיבורי קמפיינים פעילים ו-${input.okChecks} שירותים מחוברים ללא שגיאות.`,
    );
  } else {
    lines.push(
      `נמצאו ${input.issueCount} נקודות לטיפול — הפירוט בדשבורד בלבד.`,
    );
  }
  lines.push("", "🔗 *צפה בדשבורד בדיקת דופק*", input.dashboardUrl);
  return lines.join("\n");
}
