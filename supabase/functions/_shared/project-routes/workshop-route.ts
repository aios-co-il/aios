/**
 * The workshop chat's own Claude project: a carmen_project_routes row with purpose 'workshop'
 * holds a dedicated session for the marketing project, and the workshop screen's messages go
 * there instead of to Carmen's model. Chat and WhatsApp never read this purpose (route.ts).
 */
import type { DbClient } from "../supabase-clients.ts";
import { PROJECT_ROUTE_COLUMNS, type ProjectRoute } from "./route.ts";

/** The owner's active workshop route in this org, or null when they have none. */
export async function loadWorkshopRoute(
  sb: DbClient,
  tenantId: string,
  userId: string,
): Promise<ProjectRoute | null> {
  const { data, error } = await sb
    .from("carmen_project_routes")
    .select(PROJECT_ROUTE_COLUMNS)
    .eq("tenant_id", tenantId)
    .eq("owner_user_id", userId)
    .eq("active", true)
    .eq("purpose", "workshop")
    .maybeSingle();
  if (error) {
    throw new Error(`workshop route lookup: ${error.message}`);
  }
  return data;
}

/** What the project's session needs to act on the board the user is looking at. */
export type WorkshopScope = {
  itemId: string | null;
  artifactId: string | null;
  sceneId: string | null;
  clientId: string | null;
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** An id the page sent, only when it is a uuid; the session reads it as data. */
export function scopeId(value: unknown): string | null {
  return typeof value === "string" && UUID_PATTERN.test(value) ? value : null;
}

/** The user's message with the open workshop board in front of it. Pure. */
export function workshopContent(message: string, scope: WorkshopScope): string {
  const open = [
    ["פרויקט", scope.itemId],
    ["ארטיפקט", scope.artifactId],
    ["סצנה", scope.sceneId],
    ["לקוח", scope.clientId],
  ]
    .filter(([, id]) => id)
    .map(([name, id]) => `${name}=${id}`)
    .join(", ");
  return [
    "[וורקשופ של AIOS] ההודעה נכתבה בצ'אט הוורקשופ.",
    open ? `על הלוח פתוח: ${open}.` : "אין פרויקט פתוח על הלוח.",
    "פועלים על הפרויקט בכלי workshop_* של Aios MCP; הלוח מתרענן מעצמו.",
    "",
    message.trim(),
  ].join("\n");
}
