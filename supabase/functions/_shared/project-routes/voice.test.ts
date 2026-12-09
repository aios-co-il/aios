import { assertEquals } from "jsr:@std/assert@1";
import type { DbClient } from "../supabase-clients.ts";
import type { CarmenWaNotify } from "../carmen-session-identity.ts";
import type { ClientSendGuard } from "../client-send/types.ts";
import { sendWhatsAppVoice } from "./voice.ts";

type Step = {
  action_type: string;
  configuration: Record<string, unknown>;
  created_at: string;
};

/**
 * A database that applies the step query's filters and ordering to the given steps, answers
 * Manus lines and groups, and records invokes.
 */
function fakeDb(steps: Array<Step>, manusLines: Array<string> = []) {
  const invoked: Array<Record<string, unknown>> = [];
  const query = (table: string) => {
    let rows: Array<Record<string, unknown>> =
      table === "automation_flow_steps"
        ? steps.map((step) => ({ ...step, step_type: "action" }))
        : table === "tenant_integrations"
          ? manusLines.map((id) => ({ id }))
          : [];
    const chain: Record<string, unknown> = {
      select: () => chain,
      eq: () => chain,
      in: (column: string, values: Array<unknown>) => {
        rows = rows.filter((row) => values.includes(row[column]));
        return chain;
      },
      order: (column: string) => {
        rows = [...rows].sort((a, b) =>
          String(a[column]).localeCompare(String(b[column])),
        );
        return chain;
      },
      limit: (count: number) =>
        Promise.resolve({ data: rows.slice(0, count), error: null }),
      maybeSingle: () =>
        Promise.resolve({ data: { id: "group-row" }, error: null }),
    };
    return chain;
  };
  const db = {
    from: query,
    functions: {
      invoke: (_name: string, options: { body: Record<string, unknown> }) => {
        invoked.push(options.body);
        return Promise.resolve({ error: null });
      },
    },
  } as unknown as DbClient;
  return { db, invoked };
}

const target = {
  tenant_id: "tenant",
  automation_id: "automation",
  chat_id: "972501234567@c.us",
  phone_number: "972501234567",
  is_group: false,
  connection_user_id: "owner",
} as unknown as CarmenWaNotify;

const allow: ClientSendGuard = () =>
  Promise.resolve({ allowed: true, recipient: null, observed: null });

Deno.test(
  "voice note (aios#1671): leaves from the line the editor picked",
  async () => {
    const { db, invoked } = fakeDb(
      [
        {
          action_type: "send_manus_message",
          configuration: { green_api_integration_id: "line-a" },
          created_at: "2026-01-01",
        },
      ],
      ["line-a", "line-b"],
    );
    assertEquals(
      await sendWhatsAppVoice(db, target, "https://api/x.ogg", allow),
      true,
    );
    assertEquals(invoked[0].integration_id, "line-a");
  },
);

Deno.test(
  "voice note (aios#1671): an earlier Green API step before a later Manus step keeps the link",
  async () => {
    const { db, invoked } = fakeDb(
      [
        {
          action_type: "send_manus_message",
          configuration: { integration_id: "line-a" },
          created_at: "2026-02-01",
        },
        {
          action_type: "send_green_api_message",
          configuration: { green_api_integration_id: "green" },
          created_at: "2026-01-01",
        },
      ],
      ["line-a"],
    );
    assertEquals(
      await sendWhatsAppVoice(db, target, "https://api/x.ogg", allow),
      false,
    );
    assertEquals(invoked.length, 0);
  },
);

Deno.test(
  "voice note (aios#1671): a chat the client send guard refuses gets no audio",
  async () => {
    const { db, invoked } = fakeDb([
      {
        action_type: "send_manus_message",
        configuration: { integration_id: "line-a" },
        created_at: "2026-01-01",
      },
    ]);
    const refuse = (() =>
      Promise.resolve({
        allowed: false,
        reason: "no_request_proof",
        recipient: null,
      })) as unknown as ClientSendGuard;
    assertEquals(
      await sendWhatsAppVoice(db, target, "https://api/x.ogg", refuse),
      false,
    );
    assertEquals(invoked.length, 0);
  },
);
