// Characterization of meta-whatsapp-templates' create and upload_media: each
// validation answer and every request is pinned in a snapshot, so a
// move-only refactor must leave them unchanged.
// Update with: deno test -A --no-check <this file> -- --update
import { assertSnapshot } from "jsr:@std/testing@1/snapshot";

import { act, line, LINE } from "./index.test-fixture.ts";
import {
  graph,
  rest,
  Status,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

const VALID = { name: "promo_1", body_text: "שלום {{1}}", examples: ["דנה"] };
const CREATED = graph("POST", "waba-1/message_templates", {
  id: "t-1",
  status: "PENDING",
});

/** create with `template` laid over a valid one. */
function create(template: Record<string, unknown>, routes = [CREATED]) {
  return act("create", { template: { ...VALID, ...template } }, routes);
}

Deno.test("meta-whatsapp-templates create validation", async (t) => {
  const cases: Array<[string, Record<string, unknown>]> = [
    ["bad name", { name: "Promo" }],
    ["bad category", { category: "auth" }],
    ["bad language", { language: "hebrew" }],
    ["empty body", { body_text: "  " }],
    ["long footer", { footer_text: "x".repeat(61) }],
    ["footer variable", { footer_text: "{{1}}" }],
    ["named variable", { body_text: "hi {{name}}" }],
    ["stray brace", { body_text: "hi {{1}} }}" }],
    ["gap in variables", { body_text: "{{1}} {{3}}", examples: ["a", "b"] }],
    ["missing example", { examples: [" "] }],
    ["long header", { header_format: "text", header_text: "x".repeat(61) }],
    ["header gap", { header_format: "TEXT", header_text: "{{2}}" }],
    [
      "two header variables",
      { header_format: "TEXT", header_text: "{{1}} {{2}}" },
    ],
    [
      "header example missing",
      { header_format: "TEXT", header_text: "hi {{1}}" },
    ],
    ["media without handle", { header_format: "IMAGE" }],
    ["unknown header", { header_format: "AUDIO" }],
    [
      "four buttons",
      {
        quick_replies: [
          { text: "a" },
          { text: "b" },
          { text: "c" },
          { text: "d" },
        ],
      },
    ],
    ["long button", { quick_replies: [{ text: "x".repeat(26) }] }],
  ];
  for (const [name, template] of cases) {
    await t.step(name, async () => {
      await assertSnapshot(t, (await create(template)).body);
    });
  }
});

Deno.test("meta-whatsapp-templates create", async (t) => {
  await t.step("submits a full template", async () => {
    await assertSnapshot(
      t,
      await create({
        category: "marketing",
        language: "en_US",
        header_format: "TEXT",
        header_text: "Hi {{1}}",
        header_example: "Dana",
        footer_text: "AIOS",
        quick_replies: [
          { text: " Yes ", payload: " ok " },
          { text: "" },
          { text: "No" },
        ],
      }),
    );
  });

  await t.step("submits a media header without variables", async () => {
    await assertSnapshot(
      t,
      await create({
        body_text: "Hello",
        examples: [],
        header_format: "video",
        header_handle: "h-1",
      }),
    );
  });

  await t.step("explains an on-premise number", async () => {
    await assertSnapshot(
      t,
      await create({}, [
        line({ settings: { ...LINE.settings, platform_type: "on_premise" } }),
        graph(
          "POST",
          "waba-1/message_templates",
          new Status(403, { error: { error_subcode: 2494160 } }),
        ),
      ]),
    );
  });

  await t.step("explains a WABA not cleared for templates", async () => {
    await assertSnapshot(
      t,
      await create({}, [
        graph(
          "POST",
          "waba-1/message_templates",
          new Status(400, {
            error: {
              error_user_msg:
                "You are not allowed to create or update templates",
            },
          }),
        ),
      ]),
    );
  });

  await t.step("passes another refusal on", async () => {
    await assertSnapshot(
      t,
      await create({}, [
        graph(
          "POST",
          "waba-1/message_templates",
          new Status(400, { error: { message: "dup" } }),
        ),
      ]),
    );
  });
});

Deno.test("meta-whatsapp-templates upload_media", async (t) => {
  const file = {
    mime_type: " Image/JPG ",
    file_name: " ",
    file_base64: "data:image/jpeg;base64,AQID",
  };

  await t.step("refuses an unsupported type", async () => {
    await assertSnapshot(
      t,
      (
        await act("upload_media", {
          mime_type: "audio/ogg",
          file_base64: "AQID",
        })
      ).body,
    );
  });

  await t.step("needs the file", async () => {
    await assertSnapshot(
      t,
      (await act("upload_media", { mime_type: "image/png" })).body,
    );
  });

  await t.step("refuses bad base64", async () => {
    await assertSnapshot(
      t,
      (await act("upload_media", { mime_type: "image/png", file_base64: "@@" }))
        .body,
    );
  });

  await t.step("refuses a Kapso line", async () => {
    await assertSnapshot(
      t,
      (
        await act("upload_media", file, [
          rest("GET", "kapso_whatsapp_lines", [
            { phone_number_id: "ph-1", waba_id: "waba-1" },
          ]),
        ])
      ).body,
    );
  });

  await t.step("uploads and returns the handle", async () => {
    await assertSnapshot(
      t,
      await act("upload_media", file, [
        graph("POST", "app-1/uploads", { id: "upload:s-1" }),
        graph("POST", "upload:s-1", { h: "handle-1" }),
      ]),
    );
  });

  await t.step("reports a failed upload", async () => {
    await assertSnapshot(
      t,
      (
        await act("upload_media", file, [
          graph(
            "POST",
            "app-1/uploads",
            new Status(400, { error: { message: "no" } }),
          ),
        ])
      ).body,
    );
  });
});
