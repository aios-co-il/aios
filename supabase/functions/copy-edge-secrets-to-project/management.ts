// Supabase Management API calls for copy-edge-secrets-to-project.

export const MANAGEMENT_API = "https://api.supabase.com/v1/projects";
const USER_AGENT = "aios-copy-edge-secrets-to-project/1.0";

export function managementHeaders(token: string): HeadersInit {
  return {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    "User-Agent": USER_AGENT,
  };
}

/** The project's organization, or null when the token cannot manage it. */
export async function projectOrganization(
  token: string,
  ref: string,
): Promise<string | null> {
  const resp = await fetch(`${MANAGEMENT_API}/${ref}`, {
    headers: managementHeaders(token),
  });
  if (!resp.ok) {
    console.error(
      "[copy-edge-secrets-to-project] project lookup failed",
      ref,
      resp.status,
    );
    return null;
  }
  const project = (await resp.json()) as { organization_id?: string };
  return project.organization_id || null;
}

export async function sourceSecretNames(
  token: string,
  ref: string,
): Promise<Array<string> | null> {
  const resp = await fetch(`${MANAGEMENT_API}/${ref}/secrets`, {
    headers: managementHeaders(token),
  });
  if (!resp.ok) {
    console.error(
      "[copy-edge-secrets-to-project] secret list failed",
      resp.status,
    );
    return null;
  }
  const rows = (await resp.json()) as Array<{ name?: string }>;
  return rows.map((row) => String(row.name || ""));
}
