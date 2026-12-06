import {
  envTestNumbers,
  whatsappTestSendAllowed,
} from "./staging-whatsapp-test.ts";
import { emailTestSendAllowed, envTestEmails } from "./staging-email-test.ts";
import { isSupabaseApiHost } from "./public-api/hosts.ts";

/** Installed before an Edge entrypoint loads, outside Production only
 * (outbound-guard/install.ts). Independent of APP_ENV and copied database data.
 */
export function outboundAllowed(url, method, ownOrigin) {
  const target = new URL(url);
  // Checked before the https rule: a local stack serves its own API over http.
  if (target.origin === ownOrigin) {
    // Automated Supabase Auth invitations also send real email.
    return !/^\/auth\/v1\/(invite|recover|signup|resend|otp)(\/|$)/.test(
      target.pathname,
    );
  }
  if (target.protocol !== "https:") {
    return false;
  }
  // Copied integration URLs must never invoke Production services, even with GET:
  // no other project's supabase.co host and no api*.aios.co.il custom domain.
  if (isSupabaseApiHost(target.hostname)) {
    return false;
  }
  const verb = method.toUpperCase();
  // Google report connections refresh their tokens and Microsoft connects
  // exchange their code (AIO-330) at these endpoints. The API calls that
  // follow, Graph included, are still checked separately by this guard.
  const tokenPaths = {
    "oauth2.googleapis.com": "/token",
    "login.microsoftonline.com": "/common/oauth2/v2.0/token",
  };
  if (verb === "POST" && tokenPaths[target.hostname] === target.pathname) {
    return true;
  }
  if (
    verb === "POST" &&
    ["www.googleapis.com", "searchconsole.googleapis.com"].includes(
      target.hostname,
    ) &&
    /^\/webmasters\/v3\/sites\/[^/]+\/searchAnalytics\/query$/.test(
      target.pathname,
    )
  ) {
    return true;
  }
  // Carmen can think and read reports; messaging, publishing and management stay blocked.
  const inference = {
    "api.openai.com":
      /^\/v1\/(responses|chat\/completions|embeddings|audio\/transcriptions|audio\/speech|images\/generations|images\/edits)\/?$/,
    "api.anthropic.com": /^\/v1\/messages\/?$/,
    "api.x.ai": /^\/v1\/(chat\/completions|responses|embeddings)\/?$/,
  };
  if (verb === "POST" && inference[target.hostname]?.test(target.pathname)) {
    return true;
  }
  const workspaceAgentId =
    "(?:agtch_[a-z0-9]+|[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})";
  const workspaceTriggerPath = new RegExp(
    `^/v1/workspace_agents/${workspaceAgentId}/trigger$`,
    "i",
  );
  const workspaceProbePath = new RegExp(
    `^/v1/workspace_agents/${workspaceAgentId}/?$`,
    "i",
  );
  if (
    target.hostname === "api.chatgpt.com" &&
    ((verb === "POST" && workspaceTriggerPath.test(target.pathname)) ||
      (["GET", "HEAD"].includes(verb) &&
        workspaceProbePath.test(target.pathname)))
  ) {
    return true;
  }
  if (
    verb === "POST" &&
    target.hostname === "api.cursor.com" &&
    /^\/v0\/agents(?:\/[^/]+\/followup)?$/.test(target.pathname)
  ) {
    return true;
  }
  // Claude Direct: fire one configured Claude Code routine (no other Anthropic management API).
  if (
    verb === "POST" &&
    target.hostname === "api.anthropic.com" &&
    /^\/v1\/claude_code\/routines\/trig_[A-Za-z0-9]+\/fire$/.test(
      target.pathname,
    )
  ) {
    return true;
  }
  if (
    verb === "POST" &&
    target.hostname === "googleads.googleapis.com" &&
    /\/googleAds:search(Stream)?$/.test(target.pathname)
  ) {
    return true;
  }
  if (
    verb === "POST" &&
    target.hostname === "analyticsdata.googleapis.com" &&
    /:(runReport|batchRunReports|runRealtimeReport)$/.test(target.pathname)
  ) {
    return true;
  }
  if (!["GET", "HEAD"].includes(verb)) {
    return false;
  }
  if (
    ["api.openai.com", "api.anthropic.com", "api.x.ai"].includes(
      target.hostname,
    ) &&
    /^\/v1\/(models(?:\/[^/]+)?|responses\/[^/]+)\/?$/.test(target.pathname)
  ) {
    return true;
  }
  if (
    target.hostname === "api.cursor.com" &&
    /^\/v0\/agents(?:\/[^/]+(?:\/conversation)?)?\/?$/.test(target.pathname)
  ) {
    return true;
  }
  // Some providers expose sends as GET. Only explicitly read-only analytics APIs
  // and static assets are allowed; unknown destinations fail closed.
  const readHosts = [
    "graph.facebook.com",
    "googleads.googleapis.com",
    "analyticsdata.googleapis.com",
    "searchconsole.googleapis.com",
    "www.googleapis.com",
    "api.ahrefs.com",
  ];
  if (readHosts.includes(target.hostname)) {
    // Graph API supports method overrides in the query string.
    if (
      ["method", "_method"].some(
        (key) =>
          target.searchParams.has(key) &&
          !["GET", "HEAD"].includes(target.searchParams.get(key).toUpperCase()),
      )
    ) {
      return false;
    }
    return !/\/(messages|feed|photos|videos)(\/|$)/i.test(target.pathname);
  }
  return [
    "fonts.googleapis.com",
    "fonts.gstatic.com",
    "oaidalleapiprodscus.blob.core.windows.net",
  ].includes(target.hostname);
}

export function installStagingOutboundGuard(
  ownUrl,
  runtime = globalThis,
  testNumbers = envTestNumbers(),
  testEmails = envTestEmails(),
) {
  const origin = new URL(ownUrl).origin;
  const originalFetch = runtime.fetch.bind(runtime);
  runtime.fetch = async (input, init) => {
    const url =
      typeof input === "string" || input instanceof URL
        ? String(input)
        : input.url;
    const method =
      init?.method || (input instanceof Request ? input.method : "GET");
    if (
      !outboundAllowed(url, method, origin) &&
      !(await whatsappTestSendAllowed(input, init, testNumbers)) &&
      !(await emailTestSendAllowed(input, init, testEmails))
    ) {
      // No recipient, token, body, URL query or client data enters the log.
      console.info("[staging-outbound] blocked", method, new URL(url).hostname);
      return new Response(
        JSON.stringify({
          success: false,
          dry_run: true,
          blocked: true,
          error: "staging_outbound_blocked",
        }),
        { status: 409, headers: { "Content-Type": "application/json" } },
      );
    }
    // Do not let an allowed host redirect a request to an unreviewed destination.
    return originalFetch(input, { ...init, redirect: "error" });
  };
}
