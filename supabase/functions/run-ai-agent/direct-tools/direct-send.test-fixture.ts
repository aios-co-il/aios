import { executorClient } from "../executors/executor-client.test-fixture.ts";
import { type DirectSendCall, directSender } from "./direct-send.ts";
import type { QueuedApproval } from "./queue-approval.ts";

export const USER = "22222222-2222-4222-8222-222222222222";
export const LEAD = "33333333-3333-4333-8333-333333333333";
export const GROUP = "44444444-4444-4444-8444-444444444444";

export type Resolved = {
  recipient_kind: string;
  sender_staff?: boolean;
  ambiguous?: boolean;
};

/** A database that answers the lookups, the hourly count and the log writes. */
export function fixture(
  options: {
    resolved?: Resolved | Response;
    sentThisHour?: number;
    env?: Record<string, string>;
  } = {},
) {
  const database = executorClient((request) => {
    const path = new URL(request.url).pathname;

    if (path === "/rest/v1/leads") {
      return {
        phone: "0501234567",
        company_name: null,
        contact_name: "יוסי",
        tenant_id: "t1",
      };
    }

    if (path === "/rest/v1/whatsapp_groups") {
      return {
        id: GROUP,
        group_name: "צוות",
        group_chat_id: "120363@g.us",
        tenant_id: "t1",
      };
    }

    if (path === "/rest/v1/rpc/resolve_send_recipient") {
      const resolved = options.resolved ?? { recipient_kind: "lead" };
      if (resolved instanceof Response) {
        return resolved;
      }

      return {
        client_ids: [],
        lead_id: null,
        group_id: null,
        ambiguous: false,
        sender_staff: false,
        ...resolved,
      };
    }

    if (path === "/rest/v1/agent_approval_queue" && request.method === "HEAD") {
      return new Response(null, {
        status: 200,
        headers: { "Content-Range": `*/${options.sentThisHour ?? 0}` },
      });
    }

    if (path === "/rest/v1/agent_approval_queue") {
      return request.method === "POST" ? { id: "log" } : [];
    }

    throw new Error(`Unexpected request: ${request.method} ${request.url}`);
  });
  const runs: Array<true> = [];
  const copies: Array<QueuedApproval> = [];
  const env = options.env ?? {};
  const send = directSender(
    (name) => env[name],
    async (_db, queued) => {
      copies.push(queued);
      return true;
    },
  );

  return { ...database, runs, copies, send };
}

/** A send_message call whose tool run answers result. */
export function call(
  runs: Array<true>,
  args: Record<string, unknown>,
  result: unknown = { sent_to: "יוסי" },
): DirectSendCall {
  return {
    tenantId: "t1",
    agentId: "agent",
    userId: USER,
    caller: "claude",
    callerRole: "owner",
    name: "send_message",
    args,
    run: async () => {
      runs.push(true);
      return result;
    },
  };
}

/** The method and path of each request, in order. */
export function requests(calls: Array<{ url: string; method: string }>) {
  return calls.map((c) => `${c.method} ${new URL(c.url).pathname}`);
}

/** The JSON body of a direct send's response; throws when the call was queued. */
export async function sentBody(
  response: Response | null,
): Promise<{ result: Record<string, unknown> }> {
  if (!response) {
    throw new Error("expected a direct send, got the queue");
  }

  return await response.json();
}
