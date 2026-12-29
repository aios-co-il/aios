import { z } from "npm:zod@3.25.76";
import {
  assertEquals,
  assertMatch,
  assertStrictEquals,
} from "jsr:@std/assert@1";
import { executeApprovedWorkshopTool, fakeDb } from "./test-fakes.ts";

const projectError = z.object({ error: z.string() });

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
    ).then(z.object({ open_item_id: z.string() }).parse);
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
    ).then(z.object({ success: z.boolean() }).parse);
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
    z.object({
      tenant_id: z.literal("tenant-1"),
      client_id: z.null(),
      created_by: z.literal("user-1"),
      target_channel: z.literal("video"),
      payload: z.object({
        project_type: z.literal("video"),
        department: z.literal("creative"),
        intake_source: z.literal("carmen"),
      }),
    }).parse(item?.value);

    const artifact = db.calls.find((c) => c.table === "workshop_artifacts");
    z.object({
      kind: z.literal("brief"),
      item_id: z.literal("marketing_work_items-1"),
    }).parse(artifact?.value);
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
    ).then(projectError.parse);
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
    await executeApprovedWorkshopTool(
      db,
      "tenant-1",
      "workshop_start_project",
      { brief: "מודעה לחג" },
      async (clientId) => {
        checked.push(clientId);
      },
      "user-1",
      { viewClientId: "client-7" },
    ).then(
      z.object({
        success: z.literal(true),
        client_known: z.literal(true),
        client_from_view: z.literal(true),
      }).parse,
    );
    assertEquals(checked, ["client-7"]);
    z.object({
      client_id: z.literal("client-7"),
      pipeline_id: z.literal("pipe-1"),
    }).parse(db.calls.find((c) => c.table === "marketing_work_items")?.value);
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
    ).then(
      z.object({
        success: z.boolean(),
        client_known: z.boolean(),
        client_note: z.string(),
      }).parse,
    );
    assertStrictEquals(result.success, true);
    assertStrictEquals(result.client_known, false);
    assertMatch(result.client_note, /בלי לקוח/);
    z.object({ client_id: z.null() }).parse(
      db.calls.find((c) => c.table === "marketing_work_items")?.value,
    );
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
    ).then(projectError.parse);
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
  ).then(projectError.parse);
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
    const page = z
      .object({ meta: z.object({ brief: z.string() }) })
      .parse(
        db.calls.find(
          (c) => c.table === "workshop_artifacts" && c.op === "insert",
        )?.value,
      );
    assertStrictEquals(
      page.meta.brief,
      "סרטון לכרמן\n\nפרטים שנוספו לבריף:\nסגיר: לוגו בלבד",
    );
  },
);
