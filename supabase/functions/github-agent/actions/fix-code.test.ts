import { assertEquals } from "jsr:@std/assert@1";
import { handleFixCode } from "./fix-code.ts";

const TENANT = "tenant-a";
const APPROVAL = "approval-1";

Deno.test(
  "fix-code marks approval failed when fix details missing",
  async () => {
    let finalStatus: string | null = null;
    const client = {
      from(table: string) {
        const chain = {
          select: () => chain,
          eq: () => chain,
          single: () =>
            Promise.resolve({
              data:
                table === "agent_approval_queue"
                  ? {
                      id: APPROVAL,
                      tenant_id: TENANT,
                      status: "approved",
                      proposed_changes: {},
                      title: "t",
                      description: "d",
                    }
                  : null,
              error: null,
            }),
          update(payload: { status: string }) {
            if (table === "agent_approval_queue") {
              finalStatus = payload.status;
            }
            return chain;
          },
        };
        return chain;
      },
    };

    const res = await handleFixCode(
      client,
      {
        action: "fix_code",
        tenant_id: TENANT,
        approval_id: APPROVAL,
      },
      null,
      TENANT,
      "",
      "ghp_token",
    );
    assertEquals(res.status, 400);
    assertEquals(finalStatus, "failed");
    const body = await res.json();
    assertEquals(body.success, false);
  },
);

Deno.test("fix-code scopes executed status update to tenant", async () => {
  const executedEq: Array<[string, unknown]> = [];
  let captureExecutedEq = false;

  const client = {
    from(table: string) {
      const chain = {
        select: () => chain,
        eq: (col: string, val: unknown) => {
          if (captureExecutedEq) {
            executedEq.push([col, val]);
          }
          return chain;
        },
        single: () =>
          Promise.resolve({
            data:
              table === "agent_approval_queue"
                ? {
                    id: APPROVAL,
                    tenant_id: TENANT,
                    status: "approved",
                    proposed_changes: {
                      file_path: "src/x.ts",
                      new_code: "export {}",
                    },
                    title: "t",
                    description: "d",
                  }
                : { metadata: { repo: "org/repo" } },
            error: null,
          }),
        update: (payload: { status?: string }) => {
          captureExecutedEq = payload.status === "executed";
          executedEq.length = 0;
          return chain;
        },
        insert: () => chain,
        then: (resolve: (v: { error: null }) => void) => {
          resolve({ error: null });
        },
      };
      return chain;
    },
  };

  const originalFetch = globalThis.fetch;
  globalThis.fetch = () =>
    Promise.resolve(
      new Response(
        JSON.stringify({
          sha: "filesha",
          object: { sha: "mainsha" },
          html_url: "https://github.com/org/repo/pull/1",
          number: 1,
        }),
        { status: 200 },
      ),
    );

  try {
    const res = await handleFixCode(
      client,
      {
        action: "fix_code",
        tenant_id: TENANT,
        approval_id: APPROVAL,
      },
      null,
      TENANT,
      "",
      "ghp_token",
    );
    assertEquals(res.status, 200);
    assertEquals(executedEq, [
      ["id", APPROVAL],
      ["tenant_id", TENANT],
    ]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
