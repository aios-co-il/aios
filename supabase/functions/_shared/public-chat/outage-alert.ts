// Tells the org's owner on WhatsApp that no model could answer a public chat, so they can top up
// credit before more visitors wait. At most once per 30 minutes per running instance; a failed
// alert is logged, never thrown, since the visitor already has a polite reply.
import { ownerAlertPhone } from "../staff-alert/owner-phone.ts";
import { sendStaffAlert } from "../staff-alert/send.ts";
import { tenantOwnerUserId } from "../staff-alert/tenant-owner.ts";
import type { DbClient } from "../supabase-clients.ts";

const ALERT_EVERY_MS = 30 * 60_000;
let lastAlertAt = 0;

/** The WhatsApp text: which chat stopped and why, in one line per provider. */
export function outageText(source: string, failures: Array<string>): string {
  const where = source === "onboarding-chat" ? "באונבורדינג" : "בצ'אט האתר";
  return [
    `⚠️ אף מודל לא הצליח לענות ${where}. הלקוח קיבל הודעה שנחזור אליו, והשיחה נשמרה.`,
    "כנראה נגמר קרדיט או שיש תקלה אצל הספק:",
    ...failures.map((f) => `• ${shortReason(f)}`),
  ].join("\n");
}

/** "openai: answered 429 (נגמר הקרדיט)" from a failure line, without the provider's raw body. */
export function shortReason(failure: string): string {
  const [name, ...rest] = failure.split(": ");
  const why = rest.join(": ");
  const status = why.match(/^answered (\d{3})/)?.[1];
  const credit = /insufficient_quota|credit|billing|quota/i.test(why);
  const label = status
    ? `שגיאה ${status}`
    : /timeout|abort/i.test(why)
      ? "לא ענה בזמן"
      : "תקלה";
  return `${name}: ${label}${credit ? " (נגמר הקרדיט)" : ""}`;
}

/** Alerts the owner of `tenantId` about the outage, once per ALERT_EVERY_MS. */
export async function alertModelOutage(
  db: DbClient,
  tenantId: string,
  source: string,
  failures: Array<string>,
): Promise<void> {
  if (Date.now() - lastAlertAt < ALERT_EVERY_MS) {
    return;
  }
  lastAlertAt = Date.now();
  try {
    const ownerId = await tenantOwnerUserId(db, tenantId);
    const phone = ownerId ? await ownerAlertPhone(db, tenantId, ownerId) : null;
    if (!phone) {
      console.error(
        `[public-chat] outage alert: org ${tenantId} has no owner phone`,
      );
      return;
    }
    const result = await sendStaffAlert({
      supabase: db,
      supabaseUrl: Deno.env.get("SUPABASE_URL") ?? "",
      serviceRoleKey: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      tenantId,
      phone,
      message: outageText(source, failures),
    });
    if (!result.sent) {
      console.error(
        `[public-chat] outage alert ${result.status}: ${result.error ?? ""}`,
      );
    }
  } catch (error) {
    console.error(
      "[public-chat] outage alert failed:",
      error instanceof Error ? error.message : String(error),
    );
  }
}
