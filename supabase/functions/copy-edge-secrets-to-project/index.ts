// Copy every Edge Function secret from this project to a replacement project in the
// same organization, for a region move. It runs ON the source because only Deno.env
// holds the values; the Management API returns names only. Values are never logged
// or returned. The caller's Supabase access token must manage both projects, and the
// target must be named in SECRET_COPY_TARGET_REFS, which only someone who can set
// Production secrets can do; unset, the function copies nothing.

import { corsHeaders } from "../_shared/cors.ts";
import {
  assertSafeTargetRef,
  projectRefFromSupabaseUrl,
} from "../_shared/copy-edge-secrets.ts";
import {
  allowedTargetRefs,
  assertAllowedTarget,
  assertMigrationTarget,
  selectMigrationSecrets,
} from "../_shared/copy-edge-secrets/migration.ts";
import {
  MANAGEMENT_API,
  managementHeaders,
  projectOrganization,
  sourceSecretNames,
} from "./management.ts";

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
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

  try {
    assertAllowedTarget(
      targetRef,
      allowedTargetRefs(Deno.env.get("SECRET_COPY_TARGET_REFS")),
    );
  } catch {
    console.error(
      "[copy-edge-secrets-to-project] refused target not in SECRET_COPY_TARGET_REFS",
      targetRef,
    );
    return json(403, { error: "Forbidden" });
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
    console.error("[copy-edge-secrets-to-project] set failed", setResp.status);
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
