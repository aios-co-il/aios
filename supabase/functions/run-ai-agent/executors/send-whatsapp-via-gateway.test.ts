import { assertEquals } from "jsr:@std/assert@1";
import { executorClient } from "./executor-client.test-fixture.ts";
import { executeSendWhatsappViaGateway } from "./send-whatsapp-via-gateway.ts";

/** Runs the tool in this org; the file host serves pictures, and the gateway loses the last file. */
async function sendIn(tenantId: string, files: unknown) {
  const lineReads: Array<string | null> = [];
  const { calls, context } = executorClient(
    (request) => {
      const { pathname, searchParams } = new URL(request.url);
      if (pathname.endsWith("/tenant_integrations")) {
        lineReads.push(searchParams.get("tenant_id"));
        return { id: "line-1" };
      }
      if (pathname.includes("/object/sign/")) {
        return { signedURL: "/object/sign/x?token=t" };
      }
      if (pathname.includes("/storage/")) {
        return { Key: "x" };
      }
      return { success: true, sentTo: "972500000001" };
    },
    200,
    { tenantId },
  );
  const realFetch = globalThis.fetch;
  // The client fake reads every request body as JSON, so the file's bytes are JSON too.
  globalThis.fetch = () =>
    Promise.resolve(
      new Response("1", { headers: { "content-type": "image/png" } }),
    );
  try {
    const result = await executeSendWhatsappViaGateway(
      { integrationId: "line-1", phone: "0500000001", message: "שלום", files },
      context,
    );
    return { result, calls, lineReads };
  } finally {
    globalThis.fetch = realFetch;
  }
}

Deno.test(
  "files go after the text, on the same line to the same phone, in either org",
  async () => {
    for (const org of ["org-1", "org-2"]) {
      const { result, calls, lineReads } = await sendIn(org, [
        "https://cdn.test/logo.png",
      ]);
      assertEquals(lineReads, [`eq.${org}`]);
      const uploaded = calls.filter((c) =>
        c.url.includes("/storage/v1/object/carmen-media/"),
      );
      assertEquals(uploaded.length, 1);
      assertEquals(uploaded[0].url.includes(`project-files/${org}/`), true);
      const sent = calls
        .filter((c) => c.url.endsWith("/manage-manus-wa"))
        .map((c) => c.body as Record<string, unknown>);
      assertEquals(sent.length, 2);
      assertEquals(sent[0].message, "שלום");
      for (const { integrationId, phone } of sent) {
        assertEquals([integrationId, phone], ["line-1", "0500000001"]);
      }
      assertEquals(
        (sent[1].file as Record<string, unknown>).filename,
        "logo.png",
      );
      assertEquals(result.files_sent, 1);
    }
  },
);

Deno.test("a file that can't go stops the text too", async () => {
  const { result, calls } = await sendIn("org-1", ["http://cdn.test/a.png"]);
  assertEquals("error" in result, true);
  assertEquals(
    calls.some((c) => c.url.endsWith("/manage-manus-wa")),
    false,
  );
});
