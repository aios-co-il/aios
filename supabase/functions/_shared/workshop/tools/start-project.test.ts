import { z } from "npm:zod@3.25.76";
import {
  assertEquals,
  assertMatch,
  assertStrictEquals,
} from "jsr:@std/assert@1";
import { executeApprovedWorkshopTool, fakeDb } from "./test-fakes.ts";

Deno.test(
  "a project open on the board is continued, not replaced by a new one",
  async () => {
    const db = fakeDb();
    const refused = await executeApprovedWorkshopTool(
      db,
      "tenant-1",
      "workshop_start_project",
      { brief: "סרטון של הדמות המסומנת רוקדת" },
      async () => {},
      "user-1",
      {
        openItemId: "item-open",
        userText: "תכיני לי סרטון של הדמות המסומנת",
      },
    ).then(z.record(z.unknown()).parse);
    assertStrictEquals(refused.open_item_id, "item-open");
    assertStrictEquals(
      db.calls.some((c) => c.op === "insert"),
      false,
    );

    const asked = await executeApprovedWorkshopTool(
      db,
      "tenant-1",
      "workshop_start_project",
      { brief: "מודעה לסניף" },
      async () => {},
      "user-1",
      {
        openItemId: "item-open",
        userText: "תפתחי פרויקט חדש למודעה לסניף",
      },
    ).then(z.record(z.unknown()).parse);
    assertStrictEquals(asked.success, true);
  },
);

Deno.test(
  "starting a project from one sentence decides everything and records the brief page",
  async () => {
    const db = fakeDb();
    const result = z
      .object({
        success: z.boolean(),
        item_id: z.string(),
        decided: z.object({
          format: z.string(),
          film: z.object({ scenes: z.number() }),
        }),
        workshop: z.object({ event: z.string() }),
      })
      .parse(
        await executeApprovedWorkshopTool(
          db,
          "tenant-1",
          "workshop_start_project",
          { brief: "סרטון קצר של כרמן יושבת ליד מחשב ועובדת" },
          async () => {},
          "user-1",
        ),
      );
    assertStrictEquals(result.success, true);
    assertStrictEquals(result.item_id, "marketing_work_items-1");
    assertStrictEquals(result.decided.format, "9:16");
    assertStrictEquals(result.decided.film.scenes, 5);
    assertStrictEquals(result.workshop.event, "project");

    const item = db.calls.find((c) => c.table === "marketing_work_items");
    const row = z
      .object({ payload: z.record(z.unknown()) })
      .passthrough()
      .parse(item?.value);
    assertStrictEquals(row.tenant_id, "tenant-1");
    assertStrictEquals(row.client_id, null);
    assertStrictEquals(row.created_by, "user-1");
    assertStrictEquals(row.target_channel, "video");
    assertStrictEquals(row.payload.project_type, "video");
    assertStrictEquals(row.payload.department, "creative");
    assertStrictEquals(row.payload.intake_source, "carmen");

    const artifact = db.calls.find((c) => c.table === "workshop_artifacts");
    const art = z.record(z.unknown()).parse(artifact?.value);
    assertStrictEquals(art.kind, "brief");
    assertStrictEquals(art.item_id, "marketing_work_items-1");
  },
);

Deno.test(
  "a client the caller cannot reach stops the project before anything is written",
  async () => {
    const db = fakeDb();
    const result = await executeApprovedWorkshopTool(
      db,
      "tenant-1",
      "workshop_start_project",
      { brief: "מודעה", client_id: "client-9" },
      async () => {
        throw new Error("אין הרשאה ללקוח הזה");
      },
    ).then(z.record(z.unknown()).parse);
    assertStrictEquals(result.error, "אין הרשאה ללקוח הזה");
    assertStrictEquals(db.calls.length, 0);
  },
);

Deno.test(
  "a project started with no client named goes to the client open in the workshop",
  async () => {
    const db = fakeDb({
      "rpc:workshop_creative_stage": {
        pipeline_id: "pipe-1",
        stage_id: "st-1",
      },
    });
    const checked: Array<string> = [];
    const result = await executeApprovedWorkshopTool(
      db,
      "tenant-1",
      "workshop_start_project",
      { brief: "מודעה לחג" },
      async (clientId) => {
        checked.push(clientId);
      },
      "user-1",
      { viewClientId: "client-7" },
    ).then(z.record(z.unknown()).parse);
    assertStrictEquals(result.success, true);
    assertEquals(checked, ["client-7"]);
    assertStrictEquals(result.client_known, true);
    assertStrictEquals(result.client_from_view, true);
    const row = z
      .record(z.unknown())
      .parse(db.calls.find((c) => c.table === "marketing_work_items")?.value);
    assertStrictEquals(row.client_id, "client-7");
    assertStrictEquals(row.pipeline_id, "pipe-1");
  },
);

Deno.test(
  "a client in view the caller cannot reach starts the project without a client",
  async () => {
    const db = fakeDb();
    const result = await executeApprovedWorkshopTool(
      db,
      "tenant-1",
      "workshop_start_project",
      { brief: "מודעה לחג" },
      async () => {
        throw new Error("אין הרשאה ללקוח הזה");
      },
      "user-1",
      { viewClientId: "client-7" },
    ).then(z.record(z.unknown()).parse);
    assertStrictEquals(result.success, true);
    assertStrictEquals(result.client_known, false);
    assertMatch(z.string().parse(result.client_note), /בלי לקוח/);
    const row = z
      .record(z.unknown())
      .parse(db.calls.find((c) => c.table === "marketing_work_items")?.value);
    assertStrictEquals(row.client_id, null);
    assertStrictEquals(
      db.calls.some((c) => c.table === "rpc:workshop_creative_stage"),
      false,
    );
  },
);

Deno.test(
  "a client Carmen names is checked instead of the one in view",
  async () => {
    const checked: Array<string> = [];
    const result = await executeApprovedWorkshopTool(
      fakeDb(),
      "tenant-1",
      "workshop_start_project",
      { brief: "מודעה", client_id: "client-9" },
      async (clientId) => {
        checked.push(clientId);
        throw new Error("אין הרשאה ללקוח הזה");
      },
      null,
      { viewClientId: "client-7" },
    ).then(z.record(z.unknown()).parse);
    assertEquals(checked, ["client-9"]);
    assertStrictEquals(result.error, "אין הרשאה ללקוח הזה");
  },
);

Deno.test("an empty brief is refused", async () => {
  const result = await executeApprovedWorkshopTool(
    fakeDb(),
    "tenant-1",
    "workshop_start_project",
    { brief: "   " },
  ).then(z.record(z.unknown()).parse);
  assertStrictEquals(result.error, "brief נדרש");
});

Deno.test(
  "taps on questions asked before the project existed start its brief",
  async () => {
    const db = fakeDb();
    await executeApprovedWorkshopTool(
      db,
      "tenant-1",
      "workshop_start_project",
      { brief: "סרטון לכרמן", kind: "video" },
      async () => {},
      null,
      {
        lastAssistant: "[[בחירה: סגיר | לוגו בלבד | בלי סגיר]]",
        userText: "לוגו בלבד",
      },
    );
    const inserted = z
      .object({
        payload: z.object({
          workshop_brief: z.object({ answers: z.record(z.string()) }),
        }),
      })
      .parse(
        db.calls.find(
          (c) => c.table === "marketing_work_items" && c.op === "insert",
        )?.value,
      );
    assertEquals(inserted.payload.workshop_brief.answers, {
      סגיר: "לוגו בלבד",
    });
    const page = db.calls.find(
      (c) => c.table === "workshop_artifacts" && c.op === "insert",
    )?.value as { meta: { brief: string } };
    assertStrictEquals(
      page.meta.brief,
      "סרטון לכרמן\n\nפרטים שנוספו לבריף:\nסגיר: לוגו בלבד",
    );
  },
);
