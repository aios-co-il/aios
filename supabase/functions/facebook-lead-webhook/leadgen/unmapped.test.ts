import { assertEquals } from "jsr:@std/assert@1";

import type { WebhookContext } from "../context.ts";
import { processFlowLeadgen } from "../flow/process-flow-leadgen.ts";
import type { LeadgenIntegration } from "./integration.ts";
import { recordUnmappedLeadgen } from "./unmapped.ts";

type Lookup = { data: unknown; error: unknown };

/**
 * A client whose automation_flow_steps lookups answer `lookup` and whose
 * lead_notification_events upserts are kept in `upserts`.
 */
function fakeContext(lookup: Lookup) {
  const upserts: Array<unknown> = [];
  const query = {
    select: () => query,
    eq: () => query,
    filter: () => Promise.resolve(lookup),
  };
  const supabase = {
    from: (table: string) =>
      table === "lead_notification_events"
        ? {
            upsert: (rows: unknown) => {
              upserts.push(rows);
              return Promise.resolve({ error: null });
            },
          }
        : query,
  };
  const ctx = {
    supabase,
    supabaseUrl: "https://x.supabase.co",
    serviceKey: "k",
  } as unknown as WebhookContext;
  return { ctx, upserts };
}

const change = { leadgen_id: "lg-1", form_id: "form-x", page_id: "page-1" };

function integration(
  tenantId: string,
  settings: Record<string, unknown>,
): LeadgenIntegration {
  return { tenant_id: tenantId, settings } as unknown as LeadgenIntegration;
}

/** Runs fn with console.warn and console.error silenced. */
async function quietly<T>(fn: () => Promise<T>): Promise<T> {
  const { warn, error } = console;
  console.warn = () => {};
  console.error = () => {};
  try {
    return await fn();
  } finally {
    console.warn = warn;
    console.error = error;
  }
}

function tenantsOf(upserts: Array<unknown>): Array<string> {
  return ((upserts[0] ?? []) as Array<{ tenant_id: string }>).map(
    (row) => row.tenant_id,
  );
}

Deno.test("an unsubscribed page entry does not claim the lead", async () => {
  const { ctx, upserts } = fakeContext({ data: [], error: null });
  await quietly(() =>
    recordUnmappedLeadgen(
      ctx,
      [
        integration("t-off", {
          page_subscriptions: { "page-1": { status: "unsubscribed" } },
        }),
        integration("t-on", {
          page_subscriptions: { "page-1": { status: "subscribed" } },
        }),
      ],
      change,
    ),
  );
  assertEquals(tenantsOf(upserts), ["t-on"]);
});

Deno.test("settings.page_id alone claims the lead", async () => {
  const { ctx, upserts } = fakeContext({ data: [], error: null });
  await quietly(() =>
    recordUnmappedLeadgen(
      ctx,
      [
        integration("t-page", { page_id: "page-1" }),
        integration("t-other", { page_id: "page-2" }),
      ],
      change,
    ),
  );
  assertEquals(tenantsOf(upserts), ["t-page"]);
});

Deno.test("a failed flow-trigger lookup counts as handled", async () => {
  const { ctx } = fakeContext({ data: null, error: { message: "boom" } });
  const handled = await quietly(() =>
    processFlowLeadgen(ctx, "lg-1", "form-x"),
  );
  assertEquals(handled, true);
});

Deno.test("no flow trigger for the form is not handled", async () => {
  const { ctx } = fakeContext({ data: [], error: null });
  const handled = await quietly(() =>
    processFlowLeadgen(ctx, "lg-1", "form-x"),
  );
  assertEquals(handled, false);
});
