import { assertEquals } from "jsr:@std/assert@1";
import { executePreviewReportPicture } from "./preview.ts";
import { executorClient } from "../executor-client.test-fixture.ts";

const tableId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const runId = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const direct = { surface: "agent_direct" };

Deno.test(
  "preview_report_picture queues a picture of the tenant's active table share",
  async () => {
    const f = executorClient(
      [{ share_token: "br-y51z" }, { id: runId }],
      200,
      direct,
    );

    const result = await executePreviewReportPicture(
      { table_id: tableId },
      f.context,
    );

    assertEquals(result.success, true);
    assertEquals(result.run_id, runId);
    const shares = new URL(f.calls[0].url);
    assertEquals(shares.pathname.endsWith("/table_shares"), true);
    assertEquals(shares.searchParams.get("tenant_id"), "eq.t1");
    assertEquals(shares.searchParams.get("is_active"), "eq.true");
    assertEquals(f.calls[1].method, "POST");
    assertEquals(f.calls[1].body, {
      tenant_id: "t1",
      kind: "report_shot",
      status: "queued",
      input: { share_url: "https://aios.co.il/shared/table/br-y51z" },
    });
  },
);

Deno.test(
  "preview_report_picture never creates a share for an unshared table",
  async () => {
    const f = executorClient([null], 200, direct);

    const result = await executePreviewReportPicture(
      { table_id: tableId },
      f.context,
    );

    assertEquals(result.success, false);
    assertEquals(f.calls.length, 1);
  },
);

Deno.test(
  "preview_report_picture signs a completed picture of the tenant's run",
  async () => {
    const f = executorClient(
      [
        {
          id: runId,
          status: "completed",
          output: { image_path: `t1/${runId}.jpg` },
          error: null,
        },
        { signedURL: `/object/sign/report-shots/t1/${runId}.jpg?token=x` },
      ],
      200,
      direct,
    );

    const result = await executePreviewReportPicture(
      { run_id: runId },
      f.context,
    );

    assertEquals(result.success, true);
    assertEquals(result.status, "completed");
    assertEquals(String(result.image_url).includes("token=x"), true);
    const run = new URL(f.calls[0].url).searchParams;
    assertEquals(run.get("tenant_id"), "eq.t1");
    assertEquals(run.get("kind"), "eq.report_shot");
    assertEquals(f.calls[1].url.includes(`/sign/report-shots/t1/`), true);
  },
);

Deno.test(
  "preview_report_picture never signs a path outside the tenant's folder",
  async () => {
    const f = executorClient(
      [
        {
          id: runId,
          status: "completed",
          output: { image_path: `other/${runId}.jpg` },
          error: null,
        },
      ],
      200,
      direct,
    );

    const result = await executePreviewReportPicture(
      { run_id: runId },
      f.context,
    );

    assertEquals(result.image_url, undefined);
    assertEquals(f.calls.length, 1);
  },
);

Deno.test(
  "preview_report_picture reports a failed or missing run",
  async () => {
    const failed = executorClient([
      { id: runId, status: "failed", output: {}, error: "boom" },
    ]);
    assertEquals(
      (await executePreviewReportPicture({ run_id: runId }, failed.context))
        .success,
      false,
    );
    const missing = executorClient([null], 200, direct);
    assertEquals(
      (await executePreviewReportPicture({ run_id: runId }, missing.context))
        .success,
      false,
    );
    const bad = executorClient([], 200, direct);
    assertEquals(
      (await executePreviewReportPicture({ run_id: "x" }, bad.context)).success,
      false,
    );
  },
);

Deno.test("preview_report_picture runs only from the MCP tools", async () => {
  const f = executorClient([], 200, { surface: "whatsapp" });

  const result = await executePreviewReportPicture(
    { table_id: tableId },
    f.context,
  );

  assertEquals(result.success, false);
  assertEquals(f.calls.length, 0);
});
