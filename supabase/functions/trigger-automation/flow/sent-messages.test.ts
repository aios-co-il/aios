// A flow that sends a contact two templates and then reports to the team by
// email. Nothing leaves the test: the database
// and fetch are fakes.
import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import { fakeDb } from "../../_shared/broadcast/fake-db.ts";
import type { RunContext } from "../run/run-context.ts";
import { runFlowSteps } from "./flow-steps.ts";

const T = "tenant-1";
function template(id: string, fields: Record<string, unknown>) {
  return {
    id,
    tenant_id: T,
    name: id,
    subject: null,
    body_text: null,
    body_html: null,
    html_mode: false,
    attachments: [],
    media_url: null,
    archived_at: null,
    ...fields,
  };
}
function stream(id: string, templateId: string) {
  return {
    id,
    tenant_id: T,
    origin: "automation",
    automation_id: "auto",
    automation_step_key: `contact:${templateId}`,
  };
}
const tables = {
  message_templates: [
    template("wa", {
      channel: "whatsapp",
      body_text: "היי {{contact_name}},\nראית את ההצעה?",
    }),
    template("mail", {
      channel: "email",
      subject: "ההצעה",
      body_html: "<p>שלום {{contact_name}}</p>",
    }),
  ],
  broadcasts: [stream("b1", "wa"), stream("b2", "mail")],
  tenant_integrations: [
    {
      id: "line",
      user_id: "owner",
      tenant_id: T,
      integration_type: "manus_wa",
      is_active: true,
    },
  ],
  user_roles: [{ tenant_id: T, user_id: "owner", role: "owner" }],
  broadcast_email_domains: [
    { tenant_id: T, domain: "b.test", default_local: "noreply" },
  ],
};

function step(
  id: string,
  parent: string | null,
  action_type: string,
  configuration: Record<string, unknown>,
) {
  return {
    id,
    parent_step_id: parent,
    step_type: "action",
    action_type,
    configuration,
  };
}
function report(parent: string) {
  return step("report", parent, "email", {
    email_recipients: [{ type: "email_manual", email: "team@b.test" }],
    subject_template: "נשלח",
    body_template: "איש קשר: {{contact_name}}\n\n{{sent_messages}}",
  });
}

/** The text of the report email, and the results the run stores in its log. */
async function reportText(
  payload: Record<string, unknown>,
  steps: Array<unknown>,
) {
  const { db } = fakeDb(tables);
  const realFetch = globalThis.fetch;
  const bodies: Array<{ text: string }> = [];
  globalThis.fetch = async (_url, init) => {
    bodies.push(JSON.parse(String(init?.body)));
    return Response.json({ id: "mail-1" });
  };
  Deno.env.set("SUPABASE_URL", "http://edge.test");
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "test");
  try {
    const context: RunContext = {
      supabase: db,
      requestBody: {},
      payloadData: payload,
      tenantId: T,
      runCaller: null,
      resumeAfterStepId: null,
      executionStartTime: Date.now(),
      execution: { entityKey: null } as unknown as RunContext["execution"],
    };
    const results = await runFlowSteps(
      context,
      { id: "auto", trigger_type: "lead_created" },
      steps,
      false,
    );
    return { text: bodies.at(-1)?.text, results };
  } finally {
    globalThis.fetch = realFetch;
  }
}

const sends = [
  step("s1", null, "send_template_to_contact", { template_id: "wa" }),
  step("s2", "s1", "send_template_to_contact", { template_id: "mail" }),
];

Deno.test(
  "the report email holds every message the contact was sent",
  async () => {
    const { text, results } = await reportText(
      { contact_name: "דנה", phone: "0501234567", email: "dana@b.test" },
      [...sends, report("s2")],
    );
    assertEquals(
      text,
      "איש קשר: דנה\n\nוואטסאפ:\nהיי דנה,\nראית את ההצעה?\n\nמייל:\nנושא: ההצעה\nשלום דנה",
    );
    assertEquals(JSON.stringify(results).includes("ראית"), false);
  },
);

Deno.test("a message that was skipped is not in the report", async () => {
  const { text = "" } = await reportText(
    { contact_name: "דנה", email: "dana@b.test" },
    [...sends, report("s2")],
  );
  assertStringIncludes(text, "מייל:\nנושא: ההצעה");
  assertEquals(text.includes("וואטסאפ"), false);
});
