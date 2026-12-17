import { assertEquals } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";

import { waitForRecordingFilePath } from "./wait-file-path.ts";
import { fakeDb, ok } from "./video-storage-db.test-fixture.ts";

describe("waitForRecordingFilePath", () => {
  it("returns the path as soon as the row has one", async () => {
    const { client } = fakeDb({
      zoom_recordings: [ok({ file_path: "tenant-1/meeting_bot/s.mp4" })],
    });

    const path = await waitForRecordingFilePath(client, "tenant-1", "rec-1", {
      timeoutMs: 5_000,
      pollMs: 100,
      sleep: async () => {},
      now: () => 0,
    });

    assertEquals(path, "tenant-1/meeting_bot/s.mp4");
  });

  it("polls until the path appears", async () => {
    const { client } = fakeDb({
      zoom_recordings: [
        ok({ file_path: null }),
        ok({ file_path: "tenant-1/meeting_bot/s.mp4" }),
      ],
    });
    let tick = 0;
    const now = () => tick++ * 100;

    const path = await waitForRecordingFilePath(client, "tenant-1", "rec-1", {
      timeoutMs: 500,
      pollMs: 100,
      sleep: async () => {},
      now,
    });

    assertEquals(path, "tenant-1/meeting_bot/s.mp4");
  });

  it("returns null when the wait times out", async () => {
    const { client } = fakeDb({
      zoom_recordings: [ok({ file_path: null }), ok({ file_path: null })],
    });
    let tick = 0;
    const now = () => tick++ * 100;

    const path = await waitForRecordingFilePath(client, "tenant-1", "rec-1", {
      timeoutMs: 150,
      pollMs: 100,
      sleep: async () => {},
      now,
    });

    assertEquals(path, null);
  });
});
