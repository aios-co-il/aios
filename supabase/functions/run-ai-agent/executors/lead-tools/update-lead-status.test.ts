import { assert, assertEquals } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing@1/bdd";
import { executorClient } from "../executor-client.test-fixture.ts";
import { executeLeadTool } from "./dispatch.ts";
import type { LeadStatusRequest } from "./lead-status-options.ts";

const OPTIONS = {
  stages: [
    { key: "new", label: "חדש" },
    { key: "closed", label: "נסגר" },
  ],
  response_statuses: [
    { key: "no_answer_1", label: "אין מענה 1" },
    { key: "not_relevant", label: "לא רלוונטי" },
  ],
};

const TABLES: Record<string, unknown> = {
  leads: { tenant_id: "t1" },
  lead_pipeline_stages: OPTIONS.stages.map(({ key, label }) => ({
    stage_key: key,
    label,
  })),
  lead_statuses: OPTIONS.response_statuses.map(({ key, label }) => ({
    status_key: key,
    label,
  })),
};

/** An org with two stages and two response statuses. */
function org() {
  return executorClient(
    (request) => TABLES[new URL(request.url).pathname.split("/").at(-1) ?? ""],
  );
}

/** Runs update_lead_status and returns its answer and the calls that wrote. */
async function update(request: LeadStatusRequest) {
  const { calls, context } = org();
  const answer = await executeLeadTool(
    { name: "update_lead_status", args: { lead_id: "lead", ...request } },
    context,
  );
  return { answer, writes: calls.filter((call) => call.method !== "GET") };
}

describe("update_lead_status", () => {
  for (const { title, request, written } of [
    {
      title: "sets a response status by the label the screen shows",
      request: { response_status: " לא רלוונטי " },
      written: { response_status: "not_relevant" },
    },
    {
      title: "sets a response status by key",
      request: { response_status: "no_answer_1" },
      written: { response_status: "no_answer_1" },
    },
    {
      title: "sets a stage by label and leaves the response status",
      request: { status: "נסגר", response_status: "" },
      written: { status: "closed" },
    },
    {
      title: "sets both in one write",
      request: { status: "closed", response_status: "אין מענה 1" },
      written: { status: "closed", response_status: "no_answer_1" },
    },
  ]) {
    it(title, async () => {
      const { writes } = await update(request);

      assertEquals(
        writes.map((call) => call.body),
        [written],
      );
      const query = new URL(writes[0].url).searchParams;
      assertEquals(query.get("id"), "eq.lead");
      assertEquals(query.get("tenant_id"), "eq.t1");
    });
  }

  for (const { title, request, hint } of [
    {
      title: "an unknown name",
      request: { status: "אין כזה" },
      hint: 'אין בארגון שלב בשם "אין כזה"',
    },
    {
      title: "a response status given as a stage",
      request: { status: "לא רלוונטי" },
      hint: "קראי שוב עם response_status",
    },
    {
      title: "a stage given as a response status",
      request: { response_status: "נסגר" },
      hint: "קראי שוב עם status",
    },
    {
      title: "one known and one unknown name",
      request: { status: "closed", response_status: "אין כזה" },
      hint: 'אין בארגון סטטוס תגובה בשם "אין כזה"',
    },
  ]) {
    it(`changes nothing for ${title} and answers with the options`, async () => {
      const { answer, writes } = await update(request);

      assertEquals(writes, []);
      assert("error" in answer && String(answer.error).includes(hint));
      assertEquals(answer, { success: false, error: answer.error, ...OPTIONS });
    });
  }
});

describe("list_lead_statuses", () => {
  it("lists the caller's own org only, active options in order", async () => {
    const { calls, context } = org();
    const answer = await executeLeadTool(
      { name: "list_lead_statuses", args: {} },
      context,
    );

    assertEquals(answer, OPTIONS);
    assertEquals(calls.length, 2);
    for (const call of calls) {
      const query = new URL(call.url).searchParams;
      assertEquals(query.get("tenant_id"), "eq.t1");
      assertEquals(query.get("is_active"), "eq.true");
      assertEquals(query.get("order"), "sort_order.asc");
    }
  });
});
