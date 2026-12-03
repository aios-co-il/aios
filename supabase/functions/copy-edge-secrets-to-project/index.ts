// Copy every Edge Function secret from this project to a replacement project in the
// same organization, for a region move. It runs ON the source because only Deno.env
// holds the values; the Management API returns names only. Values are never logged
// or returned. The caller's Supabase access token must manage both projects.

import { corsHeaders } from "../_shared/cors.ts";
import {
  assertSafeTargetRef,
  projectRefFromSupabaseUrl,
} from "../_shared/copy-edge-secrets.ts";
import {
  assertMigrationTarget,
  selectMigrationSecrets,
} from "../_shared/copy-edge-secrets/migration.ts";

const MANAGEMENT_API = "https://api.supabase.com/v1/projects";
const USER_AGENT = "aios-copy-edge-secrets-to-project/1.0";

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function managementHeaders(token: string): HeadersInit {
  return {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    "User-Agent": USER_AGENT,
  };
}

/** The project's organization, or null when the token cannot manage it. */
async function projectOrganization(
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

async function sourceSecretNames(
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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return json(405, { error: "POST only" });
  }

  const token = (req.headers.get("Authorization") || "")
    .replace(/^Bearer\s+/i, "")
    .trim();
  const sourceRef = projectRefFromSupabaseUrl(Deno.env.get("SUPABASE_URL"));
  if (!sourceRef) {
    return json(500, { error: "SUPABASE_URL missing" });
  }
  if (!token) {
    return json(401, { error: "Unauthorized" });
  }

  let body: { target_ref?: string } = {};
  try {
    body = await req.json();
  } catch {
    return json(400, { error: "Invalid JSON" });
  }

  let targetRef: string;
  try {
    targetRef = assertSafeTargetRef(String(body.target_ref || ""), sourceRef);
  } catch (e) {
    return json(400, { error: String((e as Error).message || e) });
  }

  const sourceOrg = await projectOrganization(token, sourceRef);
  if (!sourceOrg) {
    return json(401, { error: "Unauthorized" });
  }
  const targetOrg = await projectOrganization(token, targetRef);
  try {
    assertMigrationTarget(
      { ref: sourceRef, organizationId: sourceOrg },
      { ref: targetRef, organizationId: targetOrg || "" },
    );
  } catch (e) {
    return json(400, { error: String((e as Error).message || e) });
  }

  const names = await sourceSecretNames(token, sourceRef);
  if (!names) {
    return json(502, { error: "could not list source secrets" });
  }

  const payload: Array<{ name: string; value: string }> = [];
  const missing: Array<string> = [];
  for (const name of selectMigrationSecrets(names)) {
    const value = Deno.env.get(name) || "";
    if (value) {
      payload.push({ name, value });
    } else {
      missing.push(name);
    }
  }

  const setResp = await fetch(`${MANAGEMENT_API}/${targetRef}/secrets`, {
    method: "POST",
    headers: managementHeaders(token),
    body: JSON.stringify(payload),
  });
  if (!setResp.ok) {
    console.error(
      "[copy-edge-secrets-to-project] set failed",
      setResp.status,
      (await setResp.text()).slice(0, 200),
    );
    return json(502, {
      error: `target secrets set ${setResp.status}`,
      copied: [],
      missing,
    });
  }

  console.log(
    "[copy-edge-secrets-to-project] copied",
    payload.length,
    "secrets to",
    targetRef,
  );
  return json(200, {
    ok: true,
    source: sourceRef,
    target: targetRef,
    copied: payload.map((s) => s.name),
    missing,
  });
});
