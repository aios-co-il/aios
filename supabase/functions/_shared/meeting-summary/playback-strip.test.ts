import { assertEquals } from "jsr:@std/assert@1";

import { stripSummaryPlaybackMarkdown } from "./playback-strip.ts";

Deno.test("stripSummaryPlaybackMarkdown removes leading playback line", () => {
  const link = "https://staging.aios.co.il/t/acme/recordings?recording=rec-1";
  const raw = `## סיכום`;
  const withLine = `[▶ הקלטת הפגישה](${link})\n\n${raw}`;
  assertEquals(stripSummaryPlaybackMarkdown(withLine), raw);
  assertEquals(stripSummaryPlaybackMarkdown(raw), raw);
});
