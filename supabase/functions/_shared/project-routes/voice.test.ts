import { assertEquals } from "jsr:@std/assert@1";
import type { DbClient } from "../supabase-clients.ts";
import type { CarmenWaNotify } from "../carmen-session-identity.ts";
import type { ClientSendGuard } from "../client-send/types.ts";
import { sendWhatsAppVoice } from "./voice.ts";

type Step = { action_type: string; configuration: Record<string, unknown> };

/** A database whose earliest send step, Manus lines and groups the test sets; records invokes. */
function fakeDb(step: Step | null, manusLines: Array<string> = []) {
  const invoked: Array<Record<string, unknown>> = [];
  const query = (table: string) => {
    const result =
      table === "automation_flow_steps"
        ? { data: step ? [step] : [], error: null }
        : table === "tenant_integrations"
          ? { data: manusLines.map((id) => ({ id })), error: null }
          : { data: null, error: null };
    const chain: Record<string, unknown> = {};
    for (const name of ["select", "eq", "in", "order"]) {
      chain[name] = () => chain;
    }
    chain.limit = () => Promise.resolve(result);
    chain.maybeSingle = () =>
      Promise.resolve({ data: { id: "group-row" }, error: null });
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
      {
        action_type: "send_manus_message",
        configuration: { green_api_integration_id: "line-a" },
      },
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
  "voice note (aios#1671): an earlier Green API step keeps the link",
  async () => {
    const { db, invoked } = fakeDb(
      {
        action_type: "send_green_api_message",
        configuration: { green_api_integration_id: "green" },
      },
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
    const { db, invoked } = fakeDb({
      action_type: "send_manus_message",
      configuration: { integration_id: "line-a" },
    });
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
