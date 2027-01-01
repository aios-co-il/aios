import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { viewPicture } from "./file-tools.ts";
import { toolResult } from "../_shared/mcp-rpc.ts";

const FILE = "aios-file:11111111-2222-4333-8444-555555555555.png";
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** A storage that holds these bytes at one path. */
function storeWith(path: string, bytes: Uint8Array) {
  return {
    download: (_bucket: string, asked: string) =>
      asked === path
        ? Promise.resolve({ bytes, mime: "image/png" })
        : Promise.reject(new Error("no such file")),
  };
}

/** The member's token. */
function member(tenantId: string, userId: string) {
  return { tenantId, userId, scope: "read" as const };
}

Deno.test(
  "a picture shows to the member it was sent by, and to nobody else",
  async () => {
    const path = `project-files/org-1/claude/dani/${FILE.slice(10)}`;
    const store = storeWith(path, PNG);
    const seen = await viewPicture(store, member("org-1", "dani"), {
      file: FILE,
    });
    const body = await toolResult(1, seen).json();
    assertEquals(body.result, {
      content: [{ type: "image", data: "iVBORw0KGgo=", mimeType: "image/png" }],
      isError: false,
    });
    for (const other of [member("org-1", "raya"), member("org-2", "dani")]) {
      await assertRejects(() => viewPicture(store, other, { file: FILE }));
    }
  },
);

Deno.test(
  "a file that is no picture, or no reference, is refused",
  async () => {
    const path = `project-files/org-1/claude/dani/${FILE.slice(10)}`;
    const dani = member("org-1", "dani");
    const page = storeWith(path, new TextEncoder().encode("<html>"));
    assertEquals(
      "error" in (await viewPicture(page, dani, { file: FILE })),
      true,
    );
    assertEquals(
      "error" in (await viewPicture(page, dani, { file: "x" })),
      true,
    );
    assertEquals("error" in (await viewPicture(page, dani, {})), true);
  },
);
