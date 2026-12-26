import { assertEquals, assertRejects, assertThrows } from "jsr:@std/assert@1";

import { fakeFetch } from "../_shared/testing/fake-fetch.ts";
import { fakeSupabase } from "../_shared/testing/fake-supabase.ts";
import { ownerAlertPhone } from "./alert.ts";
import { leadAlertText, readyLead, sendLead, transcriptText } from "./lead.ts";
import { MAX_MESSAGE_CHARS } from "./limits.ts";
import { parseAnswer } from "./llm.ts";
import { checkTurn, hashIp, visitorIp } from "./request.ts";

const SESSION = "11111111-2222-3333-4444-555555555555";

Deno.test("checkTurn keeps a visitor message, its session and page", () => {
  assertEquals(
    checkTurn({ message: " היי ", session_id: SESSION, page: "/academy" }),
    {
      ok: true,
      turn: { sessionId: SESSION, message: "היי", page: "/academy" },
    },
  );
});

Deno.test("checkTurn drops a malformed session id and an outside page", () => {
  assertEquals(
    checkTurn({ message: "היי", session_id: "x", page: "https://x" }),
    { ok: true, turn: { sessionId: null, message: "היי", page: "/" } },
  );
});

Deno.test("checkTurn refuses empty and over-long messages", () => {
  assertEquals(checkTurn({ message: "  " }), { ok: false, reason: "invalid" });
  assertEquals(checkTurn(null), { ok: false, reason: "invalid" });
  assertEquals(checkTurn({ message: "א".repeat(MAX_MESSAGE_CHARS + 1) }), {
    ok: false,
    reason: "too_long",
  });
});

Deno.test("checkTurn treats the honeypot and links as a bot", () => {
  assertEquals(checkTurn({ message: "היי", website: "x" }), {
    ok: false,
    reason: "spam",
    spam: "honeypot",
  });
  assertEquals(checkTurn({ message: "see www.spam.ru" }), {
    ok: false,
    reason: "spam",
    spam: "link",
  });
});

Deno.test("visitorIp prefers Cloudflare's header over a forwarded one", () => {
  const request = new Request("https://x", {
    headers: { "cf-connecting-ip": "1.1.1.1", "x-forwarded-for": "9.9.9.9" },
  });
  assertEquals(visitorIp(request), "1.1.1.1");
});

Deno.test("parseAnswer reads the reply and a lead", () => {
  assertEquals(
    parseAnswer(
      JSON.stringify({
        reply: " בשמחה ",
        lead: {
          name: "דנה",
          phone: "050-1234567",
          business: "",
          need: "לידים",
        },
      }),
    ),
    {
      reply: "בשמחה",
      lead: { name: "דנה", phone: "050-1234567", business: "", need: "לידים" },
    },
  );
  assertEquals(parseAnswer('{"reply":"היי","lead":null}'), {
    reply: "היי",
    lead: null,
  });
  assertThrows(() => parseAnswer('{"reply":""}'));
  assertThrows(() => parseAnswer("not json"));
  assertThrows(() => parseAnswer('{"reply":"היי","lead":{"name":"דוד"}}'));
  assertThrows(() => parseAnswer('{"reply":"היי","lead":"דוד"}'));
});

Deno.test("readyLead needs a name and an Israeli phone", () => {
  const lead = {
    name: "דנה",
    phone: "+972 50-123-4567",
    business: "",
    need: "",
  };
  assertEquals(readyLead(lead)?.phone, "0501234567");
  assertEquals(readyLead({ ...lead, phone: "12345" }), null);
  assertEquals(readyLead({ ...lead, name: "" }), null);
  assertEquals(readyLead(null), null);
});

Deno.test(
  "sendLead creates the lead in the given org with the transcript",
  async () => {
    const http = fakeFetch([{ body: { success: true, lead_id: "lead-1" } }]);
    const transcript = transcriptText([
      { role: "visitor", content: "היי" },
      { role: "lilo", content: "שלום" },
    ]);

    const leadId = await sendLead(
      "org-1",
      { name: "דנה", phone: "0501234567", business: "סטודיו", need: "לידים" },
      transcript,
      "/",
      {
        fetch: http.impl as typeof fetch,
        supabaseUrl: "https://db",
        crmIntakeSecret: "s",
      },
    );

    assertEquals(leadId, "lead-1");
    assertEquals(
      http.calls[0].url,
      "https://db/functions/v1/webhook-lead-intake",
    );
    assertEquals(http.calls[0].body.tenant_id, "org-1");
    assertEquals(http.calls[0].body.notes, "מבקר: היי\nלילו: שלום");
    assertEquals(
      (http.calls[0].init.headers as Record<string, string>)[
        "x-webhook-secret"
      ],
      "s",
    );
  },
);

Deno.test("sendLead throws when the intake refuses", async () => {
  const http = fakeFetch([{ status: 500, body: { error: "x" } }]);
  await assertRejects(() =>
    sendLead(
      "org-1",
      { name: "דנה", phone: "0501234567", business: "", need: "" },
      "",
      "/",
      {
        fetch: http.impl as typeof fetch,
        supabaseUrl: "https://db",
        crmIntakeSecret: "",
      },
    ),
  );
});

Deno.test(
  "hashIp is keyed: the same IP hashes apart under another secret",
  async () => {
    const a = await hashIp("1.1.1.1", "secret-a");

    assertEquals(a, await hashIp("1.1.1.1", "secret-a"));
    assertEquals(a.length, 64);
    assertEquals(a === (await hashIp("1.1.1.1", "secret-b")), false);
  },
);

Deno.test("leadAlertText keeps the visitor's long text short", () => {
  const text = leadAlertText({
    name: "א".repeat(200),
    phone: "0501234567",
    business: "",
    need: "ב".repeat(1000),
  });

  assertEquals(text.includes("א".repeat(61)), false);
  assertEquals(text.includes("ב".repeat(201)), false);
  assertEquals(text.includes("עסק: -"), true);
});

/** An in-memory db with one owner profile and campaigners in two orgs (fakeSupabase). */
function phoneDb(profile: Record<string, unknown>) {
  // The fake's type does not satisfy DbClient yet (AIO-34), as in calendar-user.test.ts.
  return fakeSupabase({
    profiles: [{ id: "u1", ...profile }],
    campaigners: [
      { id: "c1", tenant_id: "t1", phone: "972500000002" },
      { id: "c2", tenant_id: "t2", phone: "972500000009" },
    ],
  }) as unknown as Parameters<typeof ownerAlertPhone>[0];
}

Deno.test("ownerAlertPhone prefers the owner's profile phone", async () => {
  const db = phoneDb({ phone: "972500000001", campaigner_id: "c1" });

  assertEquals(await ownerAlertPhone(db, "t1", "u1"), "972500000001");
});

Deno.test(
  "ownerAlertPhone falls back to the owner's campaigner phone in the same org",
  async () => {
    assertEquals(
      await ownerAlertPhone(
        phoneDb({ phone: null, campaigner_id: "c1" }),
        "t1",
        "u1",
      ),
      "972500000002",
    );
    assertEquals(
      await ownerAlertPhone(
        phoneDb({ phone: null, campaigner_id: "c2" }),
        "t1",
        "u1",
      ),
      null,
    );
  },
);

Deno.test("ownerAlertPhone is null without any phone", async () => {
  const db = phoneDb({ phone: "", campaigner_id: null });

  assertEquals(await ownerAlertPhone(db, "t1", "u1"), null);
});
