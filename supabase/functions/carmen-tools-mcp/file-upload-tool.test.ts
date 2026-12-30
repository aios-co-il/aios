import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { uploadPathOf } from "../_shared/agent-uploads/path.ts";
import { messagingTools } from "../run-ai-agent/tool-schemas/messaging.ts";
import { FILE_UPLOAD_TOOLS, fileUploadLinks } from "./file-upload-tool.ts";
import { SERVER_INSTRUCTIONS } from "./instructions.ts";

/** Storage that signs an upload link for any path and records the bucket. */
function storage() {
  const buckets: Array<string> = [];
  const sb = {
    storage: {
      from(bucket: string) {
        buckets.push(bucket);
        return {
          createSignedUploadUrl: (path: string) =>
            Promise.resolve({
              data: { signedUrl: `https://p.supabase.co/${path}?token=t` },
              error: null,
            }),
        };
      },
    },
  };
  return { sb: sb as never, buckets };
}

Deno.test(
  "each name gets a path of the org and its link, in order",
  async () => {
    const { sb, buckets } = storage();
    const { files } = await fileUploadLinks(sb, "t1", {
      file_names: ["one.png", "two.pdf"],
    });
    assertEquals(
      files.map(({ path }) => path.split("/").pop()),
      ["one.png", "two.pdf"],
    );
    assertEquals(
      files.map(({ path }) => uploadPathOf(path, "t1")),
      files.map(({ path }) => path),
    );
    assertEquals(files[0].upload_url.includes(files[0].path), true);
    assertEquals(new Set(buckets), new Set(["carmen-media"]));
  },
);

Deno.test("a refused name or count gives no link", async () => {
  const { sb, buckets } = storage();
  for (const file_names of [
    undefined,
    [],
    Array(7).fill("a.png"),
    ["a.png", "b.svg"],
  ]) {
    await assertRejects(() => fileUploadLinks(sb, "t1", { file_names }));
  }
  assertEquals(buckets, []);
});

Deno.test("send_message and the instructions name the upload tool", () => {
  const [{ name, inputSchema }] = FILE_UPLOAD_TOOLS;
  const send = messagingTools.find((tool) => tool.name === "send_message");
  const files = send?.parameters.properties.files as {
    maxItems: number;
    description: string;
  };
  assertEquals(files.description.includes(name), true);
  assertEquals(files.maxItems, inputSchema.properties.file_names.maxItems);
  assertEquals(SERVER_INSTRUCTIONS.includes(name), true);
});
