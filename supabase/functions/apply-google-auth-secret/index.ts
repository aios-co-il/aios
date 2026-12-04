// One-off region-move helper: sets this project's Google sign-in client secret from its own
// GOOGLE_CLIENT_SECRET edge secret, so the value never leaves Supabase. The Management API
// returns the auth secret masked, which is why copying the auth config could not carry it.
// The caller passes a Supabase access token that manages this project. Delete after use.

import {
  MANAGEMENT_API,
  managementHeaders,
  projectOrganization,
} from "../copy-edge-secrets-to-project/management.ts";

function ownRef(): string {
  const host = new URL(Deno.env.get("SUPABASE_URL") ?? "").hostname;
  return host.split(".")[0];
}

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  const token = (req.headers.get("Authorization") ?? "").replace(
    /^Bearer\s+/i,
    "",
  );
  const ref = ownRef();
  if (!token || !(await projectOrganization(token, ref))) {
    return new Response("Unauthorized", { status: 401 });
  }

  const secret = Deno.env.get("GOOGLE_CLIENT_SECRET");
  if (!secret) {
    return new Response("GOOGLE_CLIENT_SECRET is not set", { status: 500 });
  }

  const resp = await fetch(`${MANAGEMENT_API}/${ref}/config/auth`, {
    method: "PATCH",
    headers: managementHeaders(token),
    body: JSON.stringify({ external_google_secret: secret }),
  });
  console.log("[apply-google-auth-secret] auth config update", resp.status);
  return Response.json(
    { project: ref, status: resp.status },
    { status: resp.ok ? 200 : 502 },
  );
});
