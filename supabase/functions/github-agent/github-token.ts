import type { GithubClient } from "./config.ts";

// ==========================================
// Get GitHub token from secure storage
// ==========================================
// The tenant's GitHub token from Vault (migration 20261211230000);
// agent_credentials keeps only a marker. A failed read throws.
/** Read the tenant's GitHub token from Vault, failing loudly on lookup errors. */
export async function getGithubToken(
  db: GithubClient,
  tenant: string,
): Promise<string | null> {
  const { data, error } = await db.rpc("github_agent_token", {
    p_tenant_id: tenant,
  });
  if (error) {
    throw new Error(`GitHub token read failed: ${error.code}`);
  }
  return typeof data === "string" && data ? data : null;
}
