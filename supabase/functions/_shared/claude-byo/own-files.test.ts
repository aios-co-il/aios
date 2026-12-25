import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import type { DbClient } from "../supabase-clients.ts";
import {
  createOwnUpload,
  keepInboundPicture,
  ownFilePath,
  withFileLinks,
} from "./own-files.ts";

const DANI = { tenantId: "psagot", userId: "dani" };
const FELIX = { tenantId: "dmm", userId: "felix" };
const ID = "11111111-2222-4333-8444-555555555555";

/** A storage that signs any path and records it. */
function signer(signed: Array<string>) {
  return () => ({
    sign: (path: string) => {
      signed.push(path);
      return Promise.resolve(`https://api.test/${path}?token=t`);
    },
  });
}

Deno.test("a reference opens only the caller's own folder", () => {
  const ref = `aios-file:${ID}.png#logo.png`;
  assertEquals(
    ownFilePath(DANI, ref),
    `project-files/psagot/claude/dani/${ID}.png`,
  );
  assertEquals(
    ownFilePath(FELIX, ref),
    `project-files/dmm/claude/felix/${ID}.png`,
  );
  for (const bad of [
    "aios-file:../felix/x.png",
    `aios-file:${ID}/../../x.png`,
    `aios-file:../../dmm/claude/felix/${ID}.png`,
    `${ID}.png`,
    "",
  ]) {
    assertEquals(ownFilePath(DANI, bad), null, bad);
  }
});

Deno.test(
  "references in files become links, each in its own member's folder",
  async () => {
    for (const owner of [DANI, FELIX]) {
      const signed: Array<string> = [];
      const args = await withFileLinks(signer(signed), owner, {
        text: "הנה",
        files: [`aios-file:${ID}.pdf#offer.pdf`, "https://cdn.test/a.png"],
      });
      const path = `project-files/${owner.tenantId}/claude/${owner.userId}/${ID}.pdf`;
      assertEquals(signed, [path]);
      assertEquals(args, {
        text: "הנה",
        files: [
          `https://api.test/${path}?token=t#offer.pdf`,
          "https://cdn.test/a.png",
        ],
      });
    }
  },
);

Deno.test(
  "a bad reference or a file never uploaded stops the call",
  async () => {
    await assertRejects(() =>
      withFileLinks(signer([]), DANI, { files: ["aios-file:../x.png"] }),
    );
    await assertRejects(
      () =>
        withFileLinks(
          () => ({ sign: () => Promise.reject(new Error("not there")) }),
          DANI,
          { files: [`aios-file:${ID}.png`] },
        ),
      Error,
      "file not found",
    );
  },
);

Deno.test("a list too long to send is not signed", async () => {
  const signed: Array<string> = [];
  const args = { files: Array(5).fill(`aios-file:${ID}.png`) };
  assertEquals(await withFileLinks(signer(signed), DANI, args), args);
  assertEquals(signed, []);
});

Deno.test(
  "an upload link names a new file in the member's folder",
  async () => {
    const paths: Array<string> = [];
    const sb = {
      storage: {
        from: () => ({
          createSignedUploadUrl: (path: string) => {
            paths.push(path);
            return Promise.resolve({
              data: { signedUrl: `https://x/${path}` },
              error: null,
            });
          },
        }),
      },
    } as unknown as DbClient;
    const { file } = await createOwnUpload(sb, DANI, "הצעת מחיר.PDF");
    assertEquals(
      paths[0].startsWith("project-files/psagot/claude/dani/"),
      true,
    );
    assertEquals(ownFilePath(DANI, file), paths[0]);
    assertEquals(decodeURIComponent(file.split("#")[1]), "הצעת מחיר.PDF");
  },
);

Deno.test("a picture that can't be read is not kept", async () => {
  const uploads: Array<string> = [];
  const store = {
    upload: (path: string) => {
      uploads.push(path);
      return Promise.resolve();
    },
  };
  const unread = {
    read: () => Promise.resolve({ ok: false, refusal: "too_large" } as const),
  };
  const broken = { read: () => Promise.reject(new Error("down")) };
  assertEquals(await keepInboundPicture(store, DANI, unread), null);
  assertEquals(await keepInboundPicture(store, DANI, broken), null);
  assertEquals(uploads, []);
});
