import { assertEquals } from "jsr:@std/assert@1";
import { filesReport, keepEveryFile } from "./files-to-send.ts";
import type { ProjectFileStore } from "./files.ts";

const store: ProjectFileStore = {
  download: () => Promise.reject(new Error("not used")),
  upload: () => Promise.resolve(),
  sign: (path) => Promise.resolve(`https://signed/${path}`),
};

/** Serves a picture, and a page at /page. */
function fetcher(url: string): Promise<Response> {
  const type = url.includes("/page") ? "text/html" : "image/png";
  return Promise.resolve(
    new Response("x", { headers: { "content-type": type } }),
  );
}

/** What the send gets for these files. */
function keep(files: unknown) {
  return keepEveryFile(() => store, "org-1", files, fetcher);
}

Deno.test(
  "keepEveryFile keeps all the files under the names given",
  async () => {
    const link = `https://cdn.test/1.png?t=1#${encodeURIComponent("לוגו חדש.png")}`;
    const kept = await keep([link, "https://cdn.test/b.png"]);
    assertEquals(
      "files" in kept && kept.files.map((file) => file.attachment.name),
      ["לוגו חדש.png", "b.png"],
    );
    assertEquals(await keep(undefined), { files: [] });
  },
);

Deno.test("keepEveryFile refuses the send when one file can't go", async () => {
  const mixed = await keep(["https://cdn.test/b.png", "https://cdn.test/page"]);
  assertEquals("error" in mixed && mixed.error.includes("page"), true);
  for (const bad of [
    "x",
    ["http://a.test/b.png"],
    Array(5).fill("https://a.test/b.png"),
  ]) {
    assertEquals("error" in (await keep(bad)), true);
  }
});

Deno.test("filesReport says the text already went when a file did not", () => {
  assertEquals(filesReport(2, []), { files_sent: 2 });
  const report = filesReport(2, ["b.png"]);
  assertEquals(report.files_sent, 1);
  assertEquals(report.files_not_confirmed, ["b.png"]);
});
