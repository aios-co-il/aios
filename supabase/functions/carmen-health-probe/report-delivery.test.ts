import { assertEquals } from "jsr:@std/assert@1";
import { fakeSupabase } from "../_shared/testing/fake-supabase.ts";
import {
  deliverHealthDigest,
  deliverHealthDigests,
} from "./report-delivery.ts";

const TENANT = "tenant-a";

const OWNER = {
  user_id: "u-owner",
  full_name: "Owner",
  phone: "0500000001",
  is_owner: true,
};

function db(
  rows: Array<unknown>,
  queued: (args: { p_chat_id?: string }) => boolean = () => true,
) {
  const notifies: Array<unknown> = [];
  const client = fakeSupabase(
    { carmen_report_recipients: rows },
    {
      rpc: {
        carmen_report_staff: () => [OWNER],
        claude_notify_david: (args: { p_chat_id?: string }) => (
          notifies.push(args),
          { queued: queued(args) }
        ),
      },
    },
  );
  return { client, notifies };
}

/** Runs `fn` with console.warn silenced (the unreachable-list warning). */
async function withoutWarnings<T>(fn: () => Promise<T>): Promise<T> {
  const warn = console.warn;
  console.warn = () => {};
  try {
    return await fn();
  } finally {
    console.warn = warn;
  }
}

Deno.test("deliverHealthDigest", async (t) => {
  await t.step("queues the digest to every configured recipient", async () => {
    const { client, notifies } = db([
      { tenant_id: TENANT, user_id: null, phone: "+972500000011", label: "A" },
      { tenant_id: TENANT, user_id: null, phone: "+972500000012", label: "B" },
    ]);

    const result = await deliverHealthDigest(client, TENANT, "health");

    assertEquals(result, { sent: true });
    assertEquals(notifies, [
      { p_message: "health", p_tenant: TENANT, p_chat_id: "972500000011" },
      { p_message: "health", p_tenant: TENANT, p_chat_id: "972500000012" },
    ]);
  });

  await t.step(
    "a list nobody on it can be reached on sends to the owners",
    async () => {
      const { client, notifies } = db([
        { tenant_id: TENANT, user_id: "u-gone", phone: null, label: null },
      ]);

      const result = await withoutWarnings(() =>
        deliverHealthDigest(client, TENANT, "health"),
      );

      assertEquals(result, { sent: true });
      assertEquals(notifies, [
        { p_message: "health", p_tenant: TENANT, p_chat_id: "972500000001" },
      ]);
    },
  );

  await t.step("an empty list sends to the owners", async () => {
    const { client, notifies } = db([]);

    await deliverHealthDigest(client, TENANT, "health");

    assertEquals(notifies, [
      { p_message: "health", p_tenant: TENANT, p_chat_id: "972500000001" },
    ]);
  });

  await t.step(
    "with nobody resolved, one notify lets claude-notify pick the staff chat",
    async () => {
      const { client, notifies } = db([]);
      const noOwnerPhone = {
        ...client,
        rpc: async (name: string, args: { p_chat_id?: string }) =>
          name === "carmen_report_staff"
            ? { data: [{ ...OWNER, phone: null }], error: null }
            : client.rpc(name, args),
      };

      const result = await deliverHealthDigest(noOwnerPhone, TENANT, "health");

      assertEquals(result, { sent: true });
      assertEquals(notifies, [{ p_message: "health", p_tenant: TENANT }]);
    },
  );

  await t.step("a failed list read is reported and sends nothing", async () => {
    const { client, notifies } = db([]);
    const failing = {
      ...client,
      rpc: async (name: string, args: { p_chat_id?: string }) =>
        name === "carmen_report_staff"
          ? { data: null, error: { message: "permission denied" } }
          : client.rpc(name, args),
    };

    const result = await deliverHealthDigest(failing, TENANT, "health");

    assertEquals(result, { sent: false, error: "permission denied" });
    assertEquals(notifies, []);
  });

  await t.step("not sent when claude-notify queued nothing", async () => {
    const { client } = db([], () => false);

    const result = await deliverHealthDigest(client, TENANT, "health");

    assertEquals(result, {
      sent: false,
      error: "claude_notify_david queued nothing",
    });
  });
});

Deno.test("deliverHealthDigests", async (t) => {
  await t.step(
    "someone two organizations report to gets one message with both",
    async () => {
      const { client, notifies } = db([
        { tenant_id: "mc", user_id: null, phone: "+972500000011", label: "D" },
        { tenant_id: "dmm", user_id: null, phone: "+972500000011", label: "D" },
        { tenant_id: "dmm", user_id: null, phone: "+972500000012", label: "L" },
      ]);

      const outcomes = await deliverHealthDigests(client, [
        { tenantId: "mc", name: "MarketingCaptain", digest: "mc health" },
        { tenantId: "dmm", name: "DMM", digest: "dmm health" },
      ]);

      assertEquals(outcomes, [
        { tenantId: "mc", sent: true },
        { tenantId: "dmm", sent: true },
      ]);
      assertEquals(notifies, [
        {
          p_message: "*MarketingCaptain*\nmc health\n\n*DMM*\ndmm health",
          p_tenant: "mc",
          p_chat_id: "972500000011",
        },
        { p_message: "dmm health", p_tenant: "dmm", p_chat_id: "972500000012" },
      ]);
    },
  );
});
