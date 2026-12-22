import { assertEquals } from "jsr:@std/assert@1";

import { MAX_FILE_BYTES } from "./download.ts";
import { createAgentUrlFileHandler } from "./handler.ts";
import type { Fetcher } from "./ports.ts";
import {
  BEARER,
  fakes,
  FILE_ID,
  linkRequest,
  post,
  redirectTo,
  source,
  TENANT,
} from "./test-fakes.ts";

Deno.test(
  "a pending video is streamed into the tenant's folder and the link redirects to it",
  async () => {
    const f = await fakes();
    const handle = createAgentUrlFileHandler({
      rows: f.rows,
      bucket: f.bucket,
      serviceRoleKey: "svc",
      bearerSecret: BEARER,
      fetcher: source("video/mp4; charset=binary", 1024),
    });

    const kept = await handle(post({ file_id: FILE_ID }));
    const link = await handle(linkRequest());

    assertEquals(await kept.json(), { status: "stored" });
    assertEquals(f.uploads, [
      {
        path: `${TENANT}/${FILE_ID}/render.mp4`,
        bytes: 1024,
        mime: "video/mp4",
      },
    ]);
    assertEquals(f.row.size, 1024);
    assertEquals(link.status, 302);
    assertEquals(
      link.headers.get("location"),
      `https://api.example.com/signed/agent-url-files/${TENANT}/${FILE_ID}/render.mp4`,
    );
  },
);

Deno.test("a second call for the same file downloads nothing", async () => {
  const f = await fakes("stored");
  const handle = createAgentUrlFileHandler({
    rows: f.rows,
    bucket: f.bucket,
    serviceRoleKey: "svc",
    bearerSecret: BEARER,
    fetcher: source("video/mp4", 10),
  });

  const res = await handle(post({ file_id: FILE_ID }));

  assertEquals(await res.json(), { status: "not_pending" });
  assertEquals(f.uploads.length, 0);
});

Deno.test(
  "files that are not media, too large, undeclared or redirected are refused and never kept",
  async () => {
    const cases: Array<[Fetcher, string]> = [
      [
        source("text/html", 10),
        "type text/html is not a kept video, image or audio type",
      ],
      [
        source("video/mp4", 0, MAX_FILE_BYTES + 1),
        `file is ${MAX_FILE_BYTES + 1} bytes, over the ${MAX_FILE_BYTES} limit`,
      ],
      [
        source("video/mp4", 10, null),
        "source did not declare the file's length",
      ],
      [source("video/mp4", 0, 0, 302), "source answered HTTP 302"],
    ];
    for (const [fetcher, reason] of cases) {
      const f = await fakes();
      const handle = createAgentUrlFileHandler({
        rows: f.rows,
        bucket: f.bucket,
        serviceRoleKey: "svc",
        bearerSecret: BEARER,
        fetcher,
      });

      const res = await handle(post({ file_id: FILE_ID }));

      assertEquals(await res.json(), { status: "failed", reason });
      assertEquals(f.row.status, "failed");
      assertEquals(f.uploads.length, 0);
    }
  },
);

Deno.test(
  "a body longer than it declared fails the upload and the file is marked failed",
  async () => {
    const f = await fakes();
    const handle = createAgentUrlFileHandler({
      rows: f.rows,
      bucket: f.bucket,
      serviceRoleKey: "svc",
      bearerSecret: BEARER,
      fetcher: source("video/mp4", 2048, 1024),
    });

    const res = await handle(post({ file_id: FILE_ID }));

    assertEquals((await res.json()).status, "failed");
    assertEquals(f.row.status, "failed");
  },
);

Deno.test("POST without the bearer is refused", async () => {
  const f = await fakes();
  const handle = createAgentUrlFileHandler({
    rows: f.rows,
    bucket: f.bucket,
    serviceRoleKey: "svc",
    bearerSecret: BEARER,
    fetcher: source("video/mp4", 10),
  });

  const res = await handle(post({ file_id: FILE_ID }, "wrong"));

  assertEquals(res.status, 401);
  assertEquals(f.row.status, "pending");
});

Deno.test(
  "the link waits while downloading and is 404 for a wrong token",
  async () => {
    const f = await fakes();
    const handle = createAgentUrlFileHandler({
      rows: f.rows,
      bucket: f.bucket,
      serviceRoleKey: "svc",
      bearerSecret: BEARER,
    });

    const waiting = await handle(linkRequest());
    const wrong = await handle(linkRequest("b".repeat(64)));

    assertEquals(waiting.status, 503);
    assertEquals(waiting.headers.get("retry-after"), "60");
    assertEquals(wrong.status, 404);
  },
);

Deno.test(
  "cleanup deletes the bytes of expired files and marks them expired",
  async () => {
    const f = await fakes("stored");
    f.row.expired = true;
    const handle = createAgentUrlFileHandler({
      rows: f.rows,
      bucket: f.bucket,
      serviceRoleKey: "svc",
      bearerSecret: BEARER,
    });

    const res = await handle(post({ cleanup: true }));

    assertEquals(await res.json(), { deleted: 1 });
    assertEquals(f.removed, [`${TENANT}/${FILE_ID}/render.mp4`]);
    assertEquals(f.row.status, "expired");
  },
);

Deno.test(
  "a redirect to an allowed host is followed and the file kept",
  async () => {
    const f = await fakes();
    const handle = createAgentUrlFileHandler({
      rows: f.rows,
      bucket: f.bucket,
      serviceRoleKey: "svc",
      bearerSecret: BEARER,
      fetcher: redirectTo("https://eu.storage.example.com/abc.mp4"),
    });

    const res = await handle(post({ file_id: FILE_ID }));

    assertEquals(await res.json(), { status: "stored" });
    assertEquals(f.uploads[0].bytes, 16);
  },
);

Deno.test(
  "a download that has not finished in 15 minutes reads as not available",
  async () => {
    const f = await fakes("fetching");
    f.row.updated_at = new Date(Date.now() - 16 * 60 * 1000).toISOString();
    const handle = createAgentUrlFileHandler({
      rows: f.rows,
      bucket: f.bucket,
      serviceRoleKey: "svc",
      bearerSecret: BEARER,
    });

    const res = await handle(linkRequest());

    assertEquals(res.status, 404);
  },
);

Deno.test(
  "a project file linked in place is signed in its own bucket and never deleted",
  async () => {
    const f = await fakes("stored");
    f.row.bucket_id = "carmen-media";
    f.row.bucket_path = `project-files/${TENANT}/a.mp4`;
    const handle = createAgentUrlFileHandler({
      rows: f.rows,
      bucket: f.bucket,
      serviceRoleKey: "svc",
      bearerSecret: BEARER,
    });

    const link = await handle(linkRequest());
    f.row.expired = true;
    const cleaned = await handle(post({ cleanup: true }));

    assertEquals(
      link.headers.get("location"),
      `https://api.example.com/signed/carmen-media/project-files/${TENANT}/a.mp4`,
    );
    assertEquals(await cleaned.json(), { deleted: 1 });
    assertEquals(f.removed, []);
    assertEquals(f.row.status, "expired");
  },
);
