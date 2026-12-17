import { assertEquals } from "jsr:@std/assert@1";

import {
  buildRecordingPlaybackAppLink,
  summaryWithPlaybackLink,
} from "./playback-link.ts";

Deno.test("buildRecordingPlaybackAppLink is tenant-scoped", () => {
  assertEquals(
    buildRecordingPlaybackAppLink(
      "rec-1",
      "acme",
      "https://staging.aios.co.il",
    ),
    "https://staging.aios.co.il/t/acme/recordings?recording=rec-1",
  );
  assertEquals(
    buildRecordingPlaybackAppLink("rec-1", "", "https://aios.co.il"),
    null,
  );
  assertEquals(
    buildRecordingPlaybackAppLink("rec-1", "acme", "https://evil.example"),
    null,
  );
});

Deno.test("summaryWithPlaybackLink prepends once", () => {
  const link = "https://aios.co.il/t/acme/recordings?recording=rec-1";
  const prefixed = summaryWithPlaybackLink("## סיכום", link);
  assertEquals(prefixed.startsWith(`[▶ הקלטת הפגישה](${link})`), true);
  assertEquals(summaryWithPlaybackLink(prefixed, link), prefixed);
});
