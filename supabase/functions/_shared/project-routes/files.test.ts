import { assert, assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import {
  PROJECT_FILE_LINK_SECONDS,
  type ProjectFileStore,
  shareStoredFiles,
} from "./files.ts";

/** A store that keeps uploads in memory and fails to download the paths it is told to. */
function fakeStore(failing: Array<string> = []) {
  const uploads: Array<{ path: string; mime: string }> = [];
  const signed: Array<{ path: string; seconds: number }> = [];
  const store: ProjectFileStore = {
    download(_bucket, path) {
      return failing.includes(path)
        ? Promise.reject(new Error("gone"))
        : Promise.resolve({ bytes: new Uint8Array([1]), mime: "image/jpeg" });
    },
    upload(path, _bytes, mime) {
      uploads.push({ path, mime });
      return Promise.resolve();
    },
    sign(path, seconds) {
      signed.push({ path, seconds });
      return Promise.resolve(`https://signed/${path}`);
    },
  };
  return { store, uploads, signed };
}

Deno.test("shareStoredFiles", async (t) => {
  await t.step(
    "copies each file into the org's project folder and signs a day-long link",
    async () => {
      const { store, uploads, signed } = fakeStore();
      const files = await shareStoredFiles(store, "tenant-1", [
        { bucket: "command-center-files", path: "u/a.jpg", name: "a.jpg" },
      ]);
      assertEquals(files.length, 1);
      assertEquals(files[0].name, "a.jpg");
      assert(uploads[0].path.startsWith("project-files/tenant-1/"));
      assert(uploads[0].path.endsWith(".jpg"));
      assertEquals(signed[0].seconds, PROJECT_FILE_LINK_SECONDS);
      assertStringIncludes(files[0].url, uploads[0].path);
    },
  );

  await t.step("leaves out a file it can't read", async () => {
    const { store } = fakeStore(["u/b.jpg"]);
    const files = await shareStoredFiles(store, "tenant-1", [
      { bucket: "x", path: "u/a.jpg", name: "a" },
      { bucket: "x", path: "u/b.jpg", name: "b" },
    ]);
    assertEquals(
      files.map((file) => file.name),
      ["a"],
    );
  });
});
