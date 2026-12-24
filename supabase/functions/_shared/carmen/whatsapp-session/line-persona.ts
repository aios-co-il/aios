import type { CarmenConnectionRole } from "../../carmen-connection-role.ts";
import type { DbClient } from "../../supabase-clients.ts";
import { isZumiName } from "../minime-packs.ts";
import type { PersonaSource } from "../persona-runtime.ts";

type Db = Pick<DbClient, "from">;

/** The receiving line: its organization, its connection and its role. */
export interface PersonaLine {
  tenantId: string;
  integrationId: string;
  role: CarmenConnectionRole | undefined;
  ownerId: string | null;
}

/**
 * Whose character a line speaks as: a line named זומי speaks as the זומי
 * character whatever its role, so an organization can keep Carmen on one line
 * and זומי on another. Otherwise a personal (secondary) line its owner's pick,
 * the organization's main line the organization's choice (AIO-654), and an
 * ownerless personal line or a line Carmen does not answer on nobody's.
 * Where the line wakes stays with the existing settings; this only names it.
 */
export async function linePersonaSource(
  db: Db,
  line: PersonaLine,
): Promise<PersonaSource | null> {
  if (line.role === "none") {
    return null;
  }
  if (isZumiName(await loadLineName(db, line))) {
    return { kind: "line", key: "zumi" };
  }
  if (line.role === "secondary") {
    return line.ownerId ? { kind: "user", userId: line.ownerId } : null;
  }
  return { kind: "organization" };
}

/** The line's name in the organization, or null when it has none or the read fails (logged). */
async function loadLineName(db: Db, line: PersonaLine): Promise<string | null> {
  const { data, error } = await db
    .from("tenant_integrations")
    .select("display_name")
    .eq("id", line.integrationId)
    .eq("tenant_id", line.tenantId)
    .maybeSingle();
  if (error) {
    console.error("[persona] line name lookup failed", error.message);
    return null;
  }
  return data?.display_name ?? null;
}
