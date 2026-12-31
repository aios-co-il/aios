import { z } from "npm:zod@3.25.76";
import { assert, assertMatch, assertStrictEquals } from "jsr:@std/assert@1";
import { executeWorkshopTool } from "../../workshop-tools.ts";
import { fakeDb, project } from "./test-fakes.ts";

const budgetReply = z.object({
  needs_budget: z.boolean().optional(),
  refused: z.string().optional(),
  approval_token: z.string().optional(),
  approval_prompt: z.string().optional(),
  say_to_user: z.string().optional(),
  message: z.never().optional(),
  success: z.boolean().optional(),
});

const projectWrite = z.object({
  payload: z
    .object({
      workshop_budget: z
        .object({
          cap_usd: z.number(),
          spent_usd: z.number(),
          request: z
            .object({
              turn_id: z.string().nullable(),
              token: z.string(),
              code: z.string(),
              asked_at: z.string(),
              cap_usd: z.number(),
            })
            .passthrough()
            .optional(),
        })
        .passthrough(),
    })
    .passthrough(),
});

Deno.test(
  "one budget approval from the user's tap covers the next paid steps",
  async () => {
    let generated = 0;
    function deps(turnId: string, userText = "") {
      return {
        turnId,
        userText,
        newToken: () => `token-${turnId}`,
        generateImage: async () => {
          generated += 1;
          return { image_url: "https://x/a.png" };
        },
      };
    }

    function call(
      db: ReturnType<typeof fakeDb>,
      args: { approval_token?: string },
      turn: string,
      userText?: string,
    ) {
      return executeWorkshopTool(
        db,
        "tenant-1",
        "workshop_make_creative",
        { item_id: "item-1", prompt: "festive table", ...args },
        async () => {},
        null,
        deps(turn, userText),
      ).then(budgetReply.parse);
    }

    function withPayload(payload: ReturnType<typeof lastPayload>) {
      return {
        "marketing_work_items:select": {
          ...project["marketing_work_items:select"],
          payload,
        },
      };
    }

    const askDb = fakeDb(project);
    const asked = await call(askDb, {}, "turn-1");
    assertStrictEquals(asked.needs_budget, true);
    assertStrictEquals(asked.refused, "no_budget");
    assertStrictEquals(asked.approval_token, "token-turn-1");
    assertMatch(
      z.string().parse(asked.approval_prompt),
      /מאשר תקציב \$1 · URN1/,
    );
    assertMatch(z.string().parse(asked.say_to_user), /מאשר תקציב \$1 · URN1/);
    assertStrictEquals("message" in asked, false);
    assertStrictEquals(generated, 0);
    const pending = lastPayload(askDb);

    const sameTurn = await call(
      fakeDb(withPayload(pending)),
      { approval_token: "token-turn-1" },
      "turn-1",
      "מאשר תקציב URN1",
    );
    assertStrictEquals(sameTurn.refused, "same_turn");

    const notUser = await call(
      fakeDb(withPayload(pending)),
      { approval_token: "token-turn-1" },
      "turn-2",
      "תמשיכי",
    );
    assertStrictEquals(notUser.refused, "not_user");
    assertStrictEquals(generated, 0);

    const approveDb = fakeDb(withPayload(pending));
    const approved = await call(
      approveDb,
      { approval_token: "token-turn-1" },
      "turn-2",
      "מאשר תקציב URN1",
    );
    assertStrictEquals(approved.success, true);
    assertStrictEquals(generated, 2);
    const budget = lastPayload(approveDb).workshop_budget;
    assert(budget.cap_usd > 0);
    assert(budget.spent_usd > 0);
    assertStrictEquals(budget.request, undefined);

    const nextDb = fakeDb(withPayload(lastPayload(approveDb)));
    const next = await call(nextDb, {}, "turn-3");
    assertStrictEquals(next.success, true);
    assertStrictEquals(generated, 4);
  },
);

Deno.test(
  "asking again keeps the open budget request the user can still approve",
  async () => {
    function deps(turnId: string) {
      return {
        turnId,
        newToken: () => `token-${turnId}`,
        generateImage: async () => ({ image_url: "https://x/a.png" }),
      };
    }

    function call(db: ReturnType<typeof fakeDb>, turn: string) {
      return executeWorkshopTool(
        db,
        "tenant-1",
        "workshop_make_creative",
        { item_id: "item-1", prompt: "festive table" },
        async () => {},
        null,
        deps(turn),
      ).then(budgetReply.parse);
    }

    const askDb = fakeDb(project);
    await call(askDb, "turn-1");
    const request = lastPayload(askDb).workshop_budget.request;
    const again = fakeDb({
      "marketing_work_items:select": {
        ...project["marketing_work_items:select"],
        payload: {
          ...project["marketing_work_items:select"].payload,
          workshop_budget: { cap_usd: 0, spent_usd: 0, request },
        },
      },
    });
    const asked = await call(again, "turn-2");
    assertStrictEquals(asked.approval_token, "token-turn-1");
    assertStrictEquals(
      lastPayload(again).workshop_budget.request?.turn_id ?? "turn-1",
      "turn-1",
    );
  },
);

/** Read the most recent project write with all pending approval fields intact. */
function lastPayload(db: ReturnType<typeof fakeDb>) {
  const update = db.calls
    .filter((c) => c.table === "marketing_work_items" && c.op === "update")
    .pop();
  return projectWrite.parse(update?.value).payload;
}
