import { assertEquals, assertRejects } from "jsr:@std/assert@1";

import { fakeSupabase } from "../../_shared/testing/fake-supabase.ts";
import { resolveCampaignerSender } from "../campaigner/sender.ts";
import { greenApiStep } from "../flow/steps/send-steps.ts";
import { runLegacyAction } from "../run/legacy-action.ts";
import { resolveWaIntegration } from "./integration.ts";
import { resolveSingleSender } from "./single-sender.ts";

const TENANT_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const TENANT_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const TENANT_C = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const MANUS_A = "a0a0a0a0-a0a0-4a0a-8a0a-a0a0a0a0a0a0";
const GREEN_A = "a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1";
const MANUS_B = "b0b0b0b0-b0b0-4b0b-8b0b-b0b0b0b0b0b0";
const GREEN_C = "c1c1c1c1-c1c1-4c1c-8c1c-c1c1c1c1c1c1";

const FOREIGN_LINE = "חיבור ה-WhatsApp שנבחר שייך לארגון אחר";

/** A Manus line of A, a Green line of A, a Manus line of B and a Green line of C; B's line is shared with C when `shared`. */
function db({ shared = false } = {}) {
  function line(id: string, tenant: string, type: string, key: string) {
    return {
      id,
      tenant_id: tenant,
      integration_type: type,
      is_active: true,
      user_id: `${key}-owner`,
      api_key: `${key}-key`,
      instance_id: null,
      settings:
        type === "manus_wa"
          ? { instance_id: `${key}-instance` }
          : { idInstance: `${key}-instance`, apiTokenInstance: `${key}-token` },
    };
  }
  return fakeSupabase(
    {
      tenant_integrations: [
        line(MANUS_A, TENANT_A, "manus_wa", "a-manus"),
        line(GREEN_A, TENANT_A, "green_api", "a-green"),
        line(MANUS_B, TENANT_B, "manus_wa", "b-manus"),
        line(GREEN_C, TENANT_C, "green_api", "c-green"),
      ],
      tenants: [{ id: TENANT_A, slug: "a" }],
    },
    {
      rpc: {
        tenant_can_use_integration: ({ p_tenant_id, p_integration_id }) =>
          shared && p_tenant_id === TENANT_C && p_integration_id === MANUS_B,
      },
    },
  );
}

/** Each resolver, with the step naming `lineId`, run in `runTenant` for an automation of `automationTenant`. */
const RESOLVERS = {
  resolveSingleSender: (
    sb: ReturnType<typeof db>,
    lineId: string,
    runTenant: string,
    automationTenant: string | null,
  ) =>
    resolveSingleSender(
      sb,
      { integration_id: lineId },
      runTenant,
      automationTenant,
    ),
  resolveWaIntegration: (
    sb: ReturnType<typeof db>,
    lineId: string,
    runTenant: string,
    automationTenant: string | null,
  ) =>
    resolveWaIntegration(
      sb,
      { integration_id: lineId },
      runTenant,
      automationTenant,
    ),
  resolveCampaignerSender: (
    sb: ReturnType<typeof db>,
    lineId: string,
    runTenant: string,
    automationTenant: string | null,
  ) => resolveCampaignerSender(sb, lineId, runTenant, automationTenant),
};

/** The instance id a resolver answered with, whatever its shape. */
function instanceOf(sender: Record<string, unknown>): unknown {
  return sender.idInstance;
}

for (const [name, resolve] of Object.entries(RESOLVERS)) {
  Deno.test(
    `${name}: an automation of A never sends through B's line`,
    async () => {
      await assertRejects(
        () => resolve(db(), MANUS_B, TENANT_A, TENANT_A),
        Error,
        FOREIGN_LINE,
      );
    },
  );

  Deno.test(
    `${name}: an automation of A sends through A's own line`,
    async () => {
      const sender = await resolve(db(), MANUS_A, TENANT_A, TENANT_A);

      assertEquals(instanceOf(sender), "a-manus-instance");
    },
  );

  Deno.test(
    `${name}: a line shared with the automation's tenant is used`,
    async () => {
      const sender = await resolve(
        db({ shared: true }),
        MANUS_B,
        TENANT_C,
        TENANT_C,
      );

      assertEquals(instanceOf(sender), "b-manus-instance");
    },
  );

  Deno.test(
    `${name}: a shared-in run keeps the owner's line, never the run tenant's say`,
    async () => {
      const own = await resolve(db(), MANUS_A, TENANT_C, TENANT_A);

      assertEquals(instanceOf(own), "a-manus-instance");
      await assertRejects(
        () => resolve(db(), GREEN_C, TENANT_C, TENANT_A),
        Error,
        FOREIGN_LINE,
      );
    },
  );

  Deno.test(
    `${name}: an automation with no tenant cannot name a line`,
    async () => {
      await assertRejects(
        () => resolve(db(), MANUS_A, TENANT_A, null),
        Error,
        FOREIGN_LINE,
      );
    },
  );

  Deno.test(
    `${name}: a failed line lookup throws instead of falling back`,
    async () => {
      const sb = fakeSupabase({}, { failing: { tenant_integrations: "boom" } });

      await assertRejects(
        () => resolve(sb, MANUS_A, TENANT_A, TENANT_A),
        Error,
        "boom",
      );
    },
  );
}

/** Runs `fn` with a fetch that records each request and answers 500; returns the request URLs. */
async function withoutNetwork(fn: () => Promise<void>): Promise<Array<string>> {
  const urls: Array<string> = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = (input: string | URL | Request) => {
    urls.push(input instanceof Request ? input.url : String(input));
    return Promise.resolve(new Response("{}", { status: 500 }));
  };
  try {
    await fn();
  } finally {
    globalThis.fetch = realFetch;
  }
  return urls;
}

Deno.test(
  "a legacy send action checks the line against the automation row's tenant",
  async () => {
    const automation = {
      id: "auto-1",
      tenant_id: TENANT_A,
      action_type: "send_manus_message",
      configuration: {
        message_template: "שלום",
        integration_id: MANUS_B,
        phone_mode: "manual",
        manual_phone: "972501234567",
      },
    };

    const sent = await withoutNetwork(async () => {
      await assertRejects(
        () => runLegacyAction(db(), null, TENANT_A, automation, {}, "manual"),
        Error,
        FOREIGN_LINE,
      );
    });

    assertEquals(sent, []);
  },
);

Deno.test(
  "a flow send step checks the line against the automation row's tenant",
  async () => {
    const stepConfig = {
      message_template: "שלום",
      integration_id: MANUS_B,
      phone_mode: "manual",
      manual_phone: "972501234567",
    };
    const call = {
      context: { supabase: db(), tenantId: TENANT_A },
      automation: { id: "auto-1", tenant_id: TENANT_A },
      step: { id: "step-1" },
      stepConfig,
      stepData: {},
      state: { previousStepOutput: null },
    };

    const sent = await withoutNetwork(async () => {
      await assertRejects(
        () =>
          greenApiStep(call as unknown as Parameters<typeof greenApiStep>[0]),
        Error,
        FOREIGN_LINE,
      );
    });

    assertEquals(sent, []);
  },
);
