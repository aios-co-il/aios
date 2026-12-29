import { z } from "npm:zod@3.25.76";
import { assert, assertEquals, assertStrictEquals } from "jsr:@std/assert@1";
import { executeApprovedWorkshopTool, fakeDb, project } from "./test-fakes.ts";

Deno.test(
  "creating images first asks for approval with the cost and spends nothing",
  async () => {
    let generated = 0;
    const db = fakeDb(project);
    const result = await executeApprovedWorkshopTool(
      db,
      "tenant-1",
      "workshop_make_creative",
      { item_id: "item-1", prompt: "festive table" },
      async () => {},
      null,
      {
        generateImage: async () => {
          generated += 1;
          return { image_url: "https://x/a.png" };
        },
      },
    ).then(
      z.object({
        needs_budget: z.boolean(),
        formats: z.array(z.string()),
        estimated_usd: z.number(),
      }).parse,
    );
    assertStrictEquals(result.needs_budget, true);
    assertEquals(result.formats, ["9:16", "4:5"]);
    assertStrictEquals(result.estimated_usd, 0.5);
    assertStrictEquals(generated, 0);
    assertStrictEquals(
      db.calls.some((c) => c.table === "workshop_artifacts"),
      false,
    );
  },
);

Deno.test(
  "after approval each format becomes a page and a failure is reported, not hidden",
  async () => {
    const db = fakeDb(project);
    const result = await executeApprovedWorkshopTool(
      db,
      "tenant-1",
      "workshop_make_creative",
      { item_id: "item-1", prompt: "festive table", confirmed: true },
      async () => {},
      null,
      {
        generateImage: async (_prompt, format) =>
          format === "9:16"
            ? { image_url: "https://x/story.png" }
            : { error: "billing hard limit" },
      },
    ).then(
      z.object({
        success: z.boolean(),
        created: z.number(),
        failed: z.array(
          z.object({ format: z.string(), error: z.string() }).strict(),
        ),
      }).parse,
    );
    assertStrictEquals(result.success, true);
    assertStrictEquals(result.created, 1);
    assertEquals(result.failed, [
      { format: "4:5", error: "billing hard limit" },
    ]);
    const written = db.calls.filter(
      (c) =>
        c.table === "workshop_artifacts" &&
        c.op === "insert" &&
        !Array.isArray(c.value),
    );
    assertStrictEquals(written.length, 1);
    const row = z
      .object({ kind: z.string(), folder: z.string(), url: z.string() })
      .parse(written[0].value);
    assertStrictEquals(row.kind, "image");
    assertStrictEquals(row.folder, "images");
    assertStrictEquals(row.url, "https://x/story.png");
  },
);

Deno.test(
  "pictures in the making show as pending pages that become the finished ones",
  async () => {
    const db = fakeDb({
      ...project,
      "workshop_artifacts:update": {
        id: "workshop_artifacts-1",
        kind: "image",
        status: "ready",
      },
    });
    const result = await executeApprovedWorkshopTool(
      db,
      "tenant-1",
      "workshop_make_creative",
      { item_id: "item-1", prompt: "festive table", confirmed: true },
      async () => {},
      null,
      {
        generateImage: async (_p: string, format: string) =>
          format === "9:16"
            ? { image_url: "https://x/story.png" }
            : { error: "billing hard limit" },
      },
    ).then(z.object({ created: z.number() }).parse);
    const opened = db.calls.find(
      (c) =>
        c.table === "workshop_artifacts" &&
        c.op === "insert" &&
        Array.isArray(c.value),
    );
    const rows = z
      .array(
        z.object({
          status: z.string(),
          meta: z.object({ placeholder: z.boolean() }),
        }),
      )
      .parse(opened?.value);
    assertStrictEquals(rows.length, 2);
    assert(rows.every((row) => row.status === "pending"));
    assert(rows.every((row) => row.meta.placeholder === true));
    const updates = db.calls
      .filter((c) => c.table === "workshop_artifacts" && c.op === "update")
      .map((c) =>
        z
          .object({
            status: z.string(),
            url: z.string().nullish(),
            meta: z.object({ text: z.string().optional() }).optional(),
          })
          .parse(c.value),
      );
    assert(updates.some((u) => u.status === "ready" && u.url));
    assert(
      updates.some(
        (u) => u.status === "failed" && u.meta?.text === "billing hard limit",
      ),
    );
    assertStrictEquals(result.created, 1);
    assertStrictEquals(
      db.calls.some(
        (c) =>
          c.table === "workshop_artifacts" &&
          c.op === "insert" &&
          !Array.isArray(c.value),
      ),
      false,
    );
  },
);

Deno.test(
  "pictures given to a tool as references also appear in the assets tab",
  async () => {
    const db = fakeDb({
      ...project,
      "workshop_assets:select": [{ id: "a", url: "https://x/old.png" }],
    });
    await executeApprovedWorkshopTool(
      db,
      "tenant-1",
      "workshop_make_creative",
      {
        item_id: "item-1",
        prompt: "table",
        reference_urls: ["https://x/old.png", "https://x/new.png"],
      },
      async () => {},
      null,
      { generateImage: async () => ({ image_url: "https://x/a.png" }) },
    );
    const rows = z
      .array(z.object({ url: z.string(), use_as_reference: z.boolean() }))
      .parse(
        db.calls.find((c) => c.table === "workshop_assets" && c.op === "insert")
          ?.value,
      );
    assertEquals(
      rows.map((r) => r.url),
      ["https://x/new.png"],
    );
    assertStrictEquals(rows[0].use_as_reference, true);
  },
);

Deno.test(
  "with a background runner the picture request returns at once and the pages settle later",
  async () => {
    const db = fakeDb(project);
    const statusUpdate = z.object({ status: z.string() });
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const background: Array<Promise<unknown>> = [];
    const result = await executeApprovedWorkshopTool(
      db,
      "tenant-1",
      "workshop_make_creative",
      { item_id: "item-1", prompt: "table", confirmed: true },
      async () => {},
      null,
      {
        background: (work) => background.push(work),
        generateImage: async () => {
          await gate;
          return { image_url: "https://x/a.png" };
        },
      },
    ).then(z.object({ started: z.boolean(), pages: z.number() }).parse);
    assertStrictEquals(result.started, true);
    assertStrictEquals(result.pages, 2);
    assertStrictEquals(
      db.calls.some(
        (c) =>
          c.table === "workshop_artifacts" &&
          c.op === "update" &&
          statusUpdate.parse(c.value).status === "ready",
      ),
      false,
      "nothing is settled before the pictures exist",
    );
    release();
    await Promise.all(background);
    const ready = db.calls.filter(
      (c) =>
        c.table === "workshop_artifacts" &&
        c.op === "update" &&
        statusUpdate.parse(c.value).status === "ready",
    );
    assertStrictEquals(ready.length, 2);
  },
);
