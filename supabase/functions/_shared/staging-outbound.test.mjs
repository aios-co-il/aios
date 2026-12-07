import { assertStrictEquals } from "jsr:@std/assert@1";
import {
  outboundAllowed,
  installStagingOutboundGuard,
} from "./staging-outbound.mjs";
const own = "https://staging.supabase.co";
Deno.test(
  "external sends and production calls blocked regardless of verb",
  () => {
    for (const [url, method] of [
      ["https://api.resend.com/emails", "POST"],
      ["https://api.telegram.org/bot123/sendMessage", "GET"],
      ["https://example.com/webhook", "POST"],
      // landing-domain: Staging never attaches or reads domains on the live Vercel project.
      ["https://api.vercel.com/v10/projects/prj_1/domains", "POST"],
      [
        "https://api.vercel.com/v9/projects/prj_1/domains/lp.example.com",
        "GET",
      ],
      ["https://api.vercel.com/v6/domains/lp.example.com/config", "GET"],
      ["https://production.supabase.co/functions/v1/trigger-automation", "GET"],
      ["https://graph.facebook.com/v22/123/messages", "POST"],
      ["https://graph.facebook.com/123/feed", "GET"],
      ["https://graph.facebook.com/v22/123?method=POST", "GET"],
      [
        "https://www.googleapis.com/calendar/v3/calendars/primary/events",
        "POST",
      ],
      [`${own}/auth/v1/invite`, "POST"],
    ]) {
      assertStrictEquals(outboundAllowed(url, method, own), false);
    }
  },
);
Deno.test(
  "Production's custom API domain and other AIOS API hosts are blocked",
  () => {
    for (const url of [
      "https://api.aios.co.il/functions/v1/trigger-automation",
      "https://api.aios.co.il/rest/v1/clients",
      "https://API.aios.co.il/storage/v1/object/public/x.png",
      "https://api-staging.aios.co.il/functions/v1/claude-notify",
    ]) {
      for (const method of ["GET", "POST"]) {
        assertStrictEquals(outboundAllowed(url, method, own), false, url);
      }
    }

    const customOwn = "https://api-staging.aios.co.il";
    assertStrictEquals(
      outboundAllowed(`${customOwn}/rest/v1/clients`, "POST", customOwn),
      true,
    );
    assertStrictEquals(
      outboundAllowed(
        "https://api.aios.co.il/rest/v1/clients",
        "GET",
        customOwn,
      ),
      false,
    );
  },
);
Deno.test(
  "Google reporting and token refresh work without allowing calendar/email writes",
  () => {
    for (const url of [
      "https://oauth2.googleapis.com/token",
      "https://www.googleapis.com/webmasters/v3/sites/https%3A%2F%2Fexample.com%2F/searchAnalytics/query",
      "https://searchconsole.googleapis.com/webmasters/v3/sites/sc-domain%3Aexample.com/searchAnalytics/query",
      "https://analyticsdata.googleapis.com/v1beta/properties/123:runReport",
      "https://googleads.googleapis.com/v23/customers/123/googleAds:searchStream",
    ]) {
      assertStrictEquals(outboundAllowed(url, "POST", own), true, url);
    }
    assertStrictEquals(
      outboundAllowed("https://oauth2.googleapis.com/revoke", "POST", own),
      false,
    );
  },
);
Deno.test("own database, analytics reads and inference stay usable", () => {
  for (const [url, method] of [
    [`${own}/rest/v1/clients`, "POST"],
    ["https://graph.facebook.com/v22/act_1/insights", "GET"],
    ["https://api.openai.com/v1/responses", "POST"],
    ["https://api.openai.com/v1/models", "GET"],
    ["https://api.cursor.com/v0/agents/bc_123", "GET"],
  ]) {
    assertStrictEquals(outboundAllowed(url, method, own), true);
  }
});
Deno.test(
  "workspace agent triggers and health probes accept UUID and legacy ids only",
  () => {
    for (const [url, method] of [
      [
        "https://api.chatgpt.com/v1/workspace_agents/bd01c76c-0d82-4966-bf48-f4002fb4d4f0/trigger",
        "POST",
      ],
      [
        "https://api.chatgpt.com/v1/workspace_agents/bd01c76c-0d82-4966-bf48-f4002fb4d4f0",
        "GET",
      ],
      [
        "https://api.chatgpt.com/v1/workspace_agents/agtch_abc123/trigger",
        "POST",
      ],
      ["https://api.chatgpt.com/v1/workspace_agents/agtch_abc123", "HEAD"],
    ]) {
      assertStrictEquals(outboundAllowed(url, method, own), true, url);
    }
    assertStrictEquals(
      outboundAllowed(
        "https://api.chatgpt.com/v1/workspace_agents/not-a-trigger/trigger",
        "POST",
        own,
      ),
      false,
    );
  },
);
Deno.test("Claude Direct can fire a routine but not manage routines", () => {
  assertStrictEquals(
    outboundAllowed(
      "https://api.anthropic.com/v1/claude_code/routines/trig_01EMLfUVZhWHw5PJxPtgdb7x/fire",
      "POST",
      own,
    ),
    true,
  );
  assertStrictEquals(
    outboundAllowed(
      "https://api.anthropic.com/v1/claude_code/routines/trig_01EMLfUVZhWHw5PJxPtgdb7x",
      "POST",
      own,
    ),
    false,
  );
  assertStrictEquals(
    outboundAllowed(
      "https://api.anthropic.com/v1/claude_code/routines",
      "POST",
      own,
    ),
    false,
  );
});
Deno.test(
  "guard never calls network for blocked request and disables redirect bypass",
  async () => {
    const calls = [];
    const runtime = {
      fetch: async (...args) => {
        calls.push(args);
        return new Response("{}");
      },
    };
    installStagingOutboundGuard(own, runtime);
    const res = await runtime.fetch(
      new Request("https://api.resend.com/emails", { method: "POST" }),
    );
    assertStrictEquals(res.status, 409);
    assertStrictEquals(calls.length, 0);
    await runtime.fetch(`${own}/rest/v1/clients`);
    assertStrictEquals(calls[0][1].redirect, "error");
  },
);
Deno.test(
  "a local stack's own http API stays usable; other http is blocked",
  () => {
    const local = "http://kong:8000";

    assertStrictEquals(
      outboundAllowed(`${local}/rest/v1/clients`, "GET", local),
      true,
    );
    assertStrictEquals(
      outboundAllowed("http://example.com/hook", "POST", local),
      false,
    );
    assertStrictEquals(
      outboundAllowed(`${local}/auth/v1/invite`, "POST", local),
      false,
    );
  },
);

Deno.test("Kapso onboarding is allowed but its sends stay blocked", () => {
  const kapso = "https://api.kapso.ai";
  for (const [url, method] of [
    [`${kapso}/platform/v1/customers`, "POST"],
    [`${kapso}/platform/v1/customers`, "GET"],
    [`${kapso}/platform/v1/customers/c-1/setup_links`, "POST"],
    [`${kapso}/platform/v1/whatsapp/phone_numbers?customer_id=c-1`, "GET"],
    [`${kapso}/platform/v1/whatsapp/phone_numbers/123/webhooks`, "POST"],
    [`${kapso}/meta/whatsapp/v24.0/987/message_templates`, "GET"],
  ]) {
    assertStrictEquals(outboundAllowed(url, method, own), true);
  }
  for (const [url, method] of [
    [`${kapso}/meta/whatsapp/v24.0/123/messages`, "POST"],
    [`${kapso}/meta/whatsapp/v24.0/987/message_templates`, "POST"],
    [`${kapso}/platform/v1/whatsapp_messages`, "POST"],
    [`${kapso}/platform/v1/customers/c-1`, "DELETE"],
  ]) {
    assertStrictEquals(outboundAllowed(url, method, own), false);
  }
});
