import { executorClient } from "../executors/executor-client.test-fixture.ts";
import {
  type DirectSendCall,
  type DirectSender,
  directSender,
} from "./direct-send.ts";
import type { QueuedApproval } from "./queue-approval.ts";

export const USER = "22222222-2222-4222-8222-222222222222";

/** A database that answers the hourly count and the log writes. */
export function fixture(
  options: {
    sentThisHour?: number;
    count?: Response;
    env?: Record<string, string>;
  } = {},
) {
  const database = executorClient((request) => {
    const path = new URL(request.url).pathname;

    if (path === "/rest/v1/agent_approval_queue" && request.method === "HEAD") {
      return (
        options.count ??
        new Response(null, {
          status: 200,
          headers: { "Content-Range": `*/${options.sentThisHour ?? 0}` },
        })
      );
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
  response: Awaited<ReturnType<DirectSender>>,
): Promise<{ result: Record<string, unknown> }> {
  if (!(response instanceof Response)) {
    throw new Error("expected a direct send, got the queue");
  }

  return await response.json();
}
