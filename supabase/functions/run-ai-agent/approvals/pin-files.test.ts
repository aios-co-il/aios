import { assertEquals } from "jsr:@std/assert@1";
import { queueDirectToolApproval } from "../direct-tools/queue-approval.ts";
import { executorClient } from "../executors/executor-client.test-fixture.ts";
import { orgApprovalAnswer } from "../org-approval/gate.ts";

const SOURCE = "https://cdn.test/offer.png";
const OWN = "/storage/v1/object/sign/carmen-media/copy";
const TOOL = "send_whatsapp_via_gateway";
const ARGS = {
  integrationId: "line-1",
  phone: "0500000001",
  message: "שלום",
  files: [SOURCE],
};

type Row = {
  tool_input: { files: Array<string> };
  description: string;
  context: Record<string, unknown>;
};

/** An org where sends wait; `source` is what the caller's link serves now. */
function org(tenantId: string, open: Array<unknown> = []) {
  const { calls, context } = executorClient(
    (request) => {
      const { pathname } = new URL(request.url);
      if (pathname.includes("/object/sign/")) {
        return { signedURL: "/object/sign/carmen-media/copy?token=t" };
      }
      if (pathname.includes("/storage/")) {
        return { Key: "x" };
      }
      if (pathname.endsWith("/tenant_agent_approval_settings")) {
        return { outbound_requires_approval: true };
      }
      if (pathname.endsWith("/tenant_integrations")) {
        return { id: "line-1" };
      }
      return request.method === "POST" ? { id: "new-row" } : open;
    },
    200,
    { tenantId, name: TOOL, surface: "whatsapp" },
  );
  return {
    context,
    rows: () =>
      calls
        .filter(
          (c) => c.method === "POST" && c.url.includes("/agent_approval_queue"),
        )
        .map((c) => c.body as Row),
    uploads: () => calls.filter((c) => c.url.includes("/object/carmen-media/")),
  };
}

/** Runs with the caller's link serving this type; the client fake needs JSON bytes. */
async function serving<T>(type: string, run: () => Promise<T>): Promise<T> {
  const realFetch = globalThis.fetch;
  globalThis.fetch = () =>
    Promise.resolve(new Response("1", { headers: { "content-type": type } }));
  try {
    return await run();
  } finally {
    globalThis.fetch = realFetch;
  }
}

/** Queues ARGS as a direct call; the row's files, and those the approver was sent. */
async function queueDirect(tenantId: string, type = "image/png") {
  const test = org(tenantId);
  const told: Array<unknown> = [];
  const response = await serving(type, () =>
    queueDirectToolApproval(
      test.context.supabase,
      {
        tenantId,
        agentId: "agent",
        userId: "user",
        caller: "claude-byo",
        callerRole: "owner",
        name: TOOL,
        args: ARGS,
      },
      (_db, queued) => {
        told.push(queued.args.files);
        return Promise.resolve(true);
      },
    ),
  );
  return { ...test, told, body: await response.json() };
}

Deno.test("a direct call waits with our copy, in either org", async () => {
  for (const tenantId of ["org-1", "org-2"]) {
    const { rows, uploads, told } = await queueDirect(tenantId);
    const [row] = rows();
    assertEquals(row.tool_input.files.length, 1);
    assertEquals(row.tool_input.files[0].includes(OWN), true);
    assertEquals(row.tool_input.files[0].endsWith("#offer.png"), true);
    assertEquals(told, [row.tool_input.files]);
    assertEquals(uploads()[0].url.includes(`project-files/${tenantId}/`), true);
  }
});

Deno.test("a file that can't be sent is refused before the queue", async () => {
  const { rows, body } = await queueDirect("org-1", "text/html");
  assertEquals(rows(), []);
  assertEquals(typeof body.result.error, "string");
  const test = org("org-1");
  const answer = await serving("text/html", () =>
    orgApprovalAnswer(ARGS, test.context),
  );
  assertEquals([answer?.success, test.rows()], [false, []]);
});

Deno.test("the org's approver reads the copy that will be sent", async () => {
  const test = org("org-1");
  const answer = await serving("image/png", () =>
    orgApprovalAnswer(ARGS, test.context),
  );
  const [row] = test.rows();
  const [file] = row.tool_input.files;
  assertEquals(file.includes(OWN), true);
  assertEquals(row.description, `שלום\n📎 ${file}`);
  assertEquals(String(answer?.summary).includes(file), true);

  // Asked again: the same open row, with the files it was queued with.
  const again = org("org-1", [{ id: "open-row", ...row }]);
  const repeated = await orgApprovalAnswer(ARGS, again.context);
  assertEquals(repeated?.approval_id, "open-row");
  assertEquals(String(repeated?.summary).includes(file), true);
  assertEquals([again.rows(), again.uploads()], [[], []]);
});
