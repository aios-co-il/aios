import type { DbClient } from "../../_shared/supabase-clients.ts";
import { ahrefsHeaders, normalizeDomain } from "../domain.ts";
import { isJsonObject, type JsonObject, jsonObjects } from "../json.ts";
import type { SnapshotClient } from "../request/client.ts";

/** A Rank Tracker project, with the mode and protocol Ahrefs tracks it with. */
export type ResolvedProject = {
  projectId: string | number;
  mode?: string;
  protocol?: string;
};

/**
 * The client's Rank Tracker project: the one in the request, else the SEO
 * table's, else the last saved report's, else the Ahrefs project whose URL
 * matches the domain. Null when none is found.
 */
export async function resolveAhrefsProjectId(
  supabase: DbClient,
  apiKey: string,
  client: SnapshotClient,
  domain: string,
  current: string | number | undefined,
): Promise<ResolvedProject | null> {
  if (current) {
    return { projectId: current };
  }
  return (
    (await projectFromSeoTables(supabase, client, domain)) ??
    (await projectFromReports(supabase, client, domain)) ??
    (await resolveProjectIdByDomain(apiKey, domain))
  );
}

/** The project an SEO table of the client names for this domain (or no domain). */
async function projectFromSeoTables(
  supabase: DbClient,
  client: SnapshotClient,
  domain: string,
): Promise<ResolvedProject | null> {
  const { data: seoTables } = await supabase
    .from("crm_tables")
    .select("integration_settings, updated_at")
    .eq("integration_type", "ahrefs")
    .or(
      `client_id.eq.${client.id},integration_settings->>clientId.eq.${client.id}`,
    )
    .order("updated_at", { ascending: false })
    .limit(20);
  for (const table of seoTables || []) {
    const settings = isJsonObject(table?.integration_settings)
      ? table.integration_settings
      : {};
    const pid = settings.ahrefs_project_id;
    if (!pid) {
      continue;
    }
    const tableDomain = normalizeDomain(
      String(settings.targetDomain || settings.domain || settings.target || ""),
    );
    if (!tableDomain || tableDomain === domain) {
      return {
        projectId: pid as string | number,
        mode: settings.ahrefs_mode as string | undefined,
        protocol: settings.ahrefs_protocol as string | undefined,
      };
    }
  }
  return null;
}

/** The project of the client's latest report with one, this domain's first. */
async function projectFromReports(
  supabase: DbClient,
  client: SnapshotClient,
  domain: string,
): Promise<ResolvedProject | null> {
  const { data: lastWithProject } = await supabase
    .from("ahrefs_reports")
    .select("metadata, domain")
    .eq("tenant_id", client.tenant_id)
    .eq("client_id", client.id)
    .not("metadata->ahrefs_project_id", "is", null)
    .order("report_date", { ascending: false })
    .limit(20);
  const rows = lastWithProject || [];
  const match =
    rows.find((r) => normalizeDomain(r.domain) === domain) || rows[0];
  const meta = isJsonObject(match?.metadata) ? match.metadata : undefined;
  const savedPid = meta?.ahrefs_project_id;
  if (savedPid) {
    return {
      projectId: savedPid as string | number,
      mode: meta?.used_mode as string | undefined,
      protocol: meta?.used_protocol as string | undefined,
    };
  }
  return null;
}

/** The Ahrefs project whose URL matches the domain (free endpoint), or null. */
async function resolveProjectIdByDomain(
  apiKey: string,
  targetDomain: string,
): Promise<ResolvedProject | null> {
  try {
    const res = await fetch(
      "https://api.ahrefs.com/v3/management/projects?output=json",
      { headers: ahrefsHeaders(apiKey) },
    );
    if (!res.ok) {
      console.warn(`projects list fetch failed: status=${res.status}`);
      return null;
    }
    const json = await res.json();
    const projects = jsonObjects(json?.projects);
    const target = normalizeDomain(targetDomain);
    const match =
      projects.find((p) => projectHost(p) === target) ||
      projects.find((p) => projectHost(p).endsWith(target)) ||
      projects.find((p) => target.endsWith(projectHost(p)));
    if (!match) {
      return null;
    }
    return {
      projectId: String(match.project_id),
      mode: match.mode as string | undefined,
      protocol: match.protocol as string | undefined,
    };
  } catch (e) {
    console.warn(
      "resolveProjectIdByDomain threw:",
      e instanceof Error ? e.message : String(e),
    );
    return null;
  }
}

/** A project's URL as a bare host. */
function projectHost(project: JsonObject): string {
  return normalizeDomain(typeof project.url === "string" ? project.url : "");
}
