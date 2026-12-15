import { assertEquals } from "jsr:@std/assert@1";
import { keepReplyFiles, withLinks } from "./files.ts";
import type { ProjectFileStore } from "../_shared/project-routes/files.ts";

/** A storage fake that records the paths it stores. */
function fakeStore(uploads: Array<string>): ProjectFileStore {
  return {
    download: () => Promise.reject(new Error("not used")),
    upload: (path) => {
      uploads.push(path);
      return Promise.resolve();
    },
    sign: (path) => Promise.resolve(`https://signed/${path}`),
  };
}

/** A response with this type and body. */
function served(type: string, body: BodyInit | null = "x", status = 200) {
  return new Response(body, { status, headers: { "content-type": type } });
}

Deno.test("keepReplyFiles", async (t) => {
  const fetched: Array<string> = [];
  /** Serves a voice note, a page, a redirect to an internal host and a huge video. */
  function fetcher(url: string): Promise<Response> {
    fetched.push(url);
    if (url.endsWith("/note.ogg")) {
      return Promise.resolve(served("audio/ogg"));
    }
    if (url.endsWith("/hop")) {
      return Promise.resolve(
        new Response(null, {
          status: 302,
          headers: { location: "https://10.0.0.5/secret.png" },
        }),
      );
    }
    if (url.endsWith("/big.mp4")) {
      const big = served("video/mp4");
      big.headers.set("content-length", String(20 * 1024 * 1024));
      return Promise.resolve(big);
    }
    return Promise.resolve(served("text/html", "<html></html>"));
  }

  await t.step("keeps a voice note as a file", async () => {
    const uploads: Array<string> = [];
    const [file] = await keepReplyFiles(
      fakeStore(uploads),
      "tenant",
      ["https://cdn.example.com/note.ogg"],
      fetcher,
    );
    assertEquals(uploads.length, 1);
    assertEquals(uploads[0].startsWith("project-files/tenant/"), true);
    assertEquals(file.kept && file.attachment.type, "file");
  });

  await t.step(
    "leaves a page, an internal redirect and an oversized video as links",
    async () => {
      const uploads: Array<string> = [];
      fetched.length = 0;
      const links = [
        "https://cdn.example.com/page.html",
        "https://cdn.example.com/hop",
        "https://cdn.example.com/big.mp4",
      ];
      const files = await keepReplyFiles(
        fakeStore(uploads),
        "tenant",
        links,
        fetcher,
      );
      assertEquals(uploads, []);
      assertEquals(
        files.map((file) => !file.kept && file.url),
        links,
      );
      assertEquals(fetched.includes("https://10.0.0.5/secret.png"), false);
    },
  );

  await t.step("never fetches an internal host", async () => {
    fetched.length = 0;
    await keepReplyFiles(
      fakeStore([]),
      "tenant",
      ["https://localhost/a.png"],
      fetcher,
    );
    assertEquals(fetched, []);
  });

  await t.step("adds one link line per file", () => {
    assertEquals(
      withLinks("[PA] hi", [
        { kept: false, name: "a.pdf", url: "https://x/a.pdf" },
      ]),
      "[PA] hi\n📎 a.pdf: https://x/a.pdf",
    );
  });
});
