import { assertEquals } from "jsr:@std/assert@1";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { sendLineMessage } from "./send-message.ts";

const GATEWAY = "https://gateway.test";
const OWN =
  "https://project.test/storage/v1/object/sign/carmen-media/a.png?t=1";
const db = {} as Pick<DbClient, "from">;

/** Sends one file with the gateway answering `reply`; what came back and what the gateway got. */
async function sendFile(
  file: Record<string, unknown>,
  reply: () => Promise<Response> = () =>
    Promise.resolve(Response.json({ success: true })),
  message?: string,
) {
  const gateway: Array<{ url: string; body: unknown }> = [];
  const realFetch = globalThis.fetch;
  const realUrl = Deno.env.get("SUPABASE_URL");
  Deno.env.set("SUPABASE_URL", "https://project.test");
  globalThis.fetch = (input, init) => {
    gateway.push({ url: String(input), body: JSON.parse(String(init?.body)) });
    return reply();
  };
  try {
    const response = await sendLineMessage(
      db,
      { base: GATEWAY, instanceId: "i1", apiKey: "k", integration: null },
      { to: "972500000001", file, message },
      {},
    );
    return { status: response.status, body: await response.json(), gateway };
  } finally {
    globalThis.fetch = realFetch;
    if (realUrl === undefined) {
      Deno.env.delete("SUPABASE_URL");
    } else {
      Deno.env.set("SUPABASE_URL", realUrl);
    }
  }
}

Deno.test(
  "a picture and a PDF go out by their own gateway routes",
  async () => {
    const picture = await sendFile({
      url: OWN,
      mimeType: "image/png",
      filename: "a.png",
    });
    assertEquals(picture.status, 200);
    assertEquals(picture.gateway, [
      {
        url: `${GATEWAY}/api/v1/instances/i1/send/image`,
        body: { to: "972500000001", filename: "a.png", imageUrl: OWN },
      },
    ]);
    const pdf = await sendFile({ url: OWN, mimeType: "application/pdf" });
    assertEquals(pdf.gateway[0].url.endsWith("/send/file"), true);
  },
);

Deno.test("a link outside our storage never reaches the gateway", async () => {
  for (const url of [
    "https://evil.test/a.png",
    "https://project.test.evil.test/storage/v1/object/sign/a.png",
    "http://10.0.0.5/a.png",
    7,
  ]) {
    const sent = await sendFile({ url, mimeType: "image/png" });
    assertEquals([sent.status, sent.gateway], [400, []]);
  }
});

Deno.test("a text beside a file is refused, not dropped", async () => {
  const both = await sendFile({ url: OWN }, undefined, "שלום");
  assertEquals([both.status, both.gateway], [400, []]);
});

Deno.test("a timeout is unknown, a refusal is an error", async () => {
  const file = { url: OWN, mimeType: "image/png" };
  const lost = await sendFile(file, () => Promise.reject(new Error("timeout")));
  assertEquals(lost.status, 202);
  assertEquals(lost.body.success, false);
  const refused = await sendFile(file, () =>
    Promise.resolve(Response.json({ success: false }, { status: 400 })),
  );
  assertEquals(refused.status, 502);
});
