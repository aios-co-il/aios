import { assertEquals } from "jsr:@std/assert@1";

import { stripSummaryPlaybackMarkdown } from "./playback-strip.ts";

Deno.test("stripSummaryPlaybackMarkdown removes leading playback line", () => {
  const link = "https://staging.aios.co.il/t/acme/recordings?recording=rec-1";
  const raw = `## סיכום`;
  const withLine = `[▶ הקלטת הפגישה](${link})\n\n${raw}`;
  assertEquals(stripSummaryPlaybackMarkdown(withLine), raw);
  assertEquals(stripSummaryPlaybackMarkdown(raw), raw);
});

Deno.test("stripSummaryPlaybackMarkdown removes playback line anywhere", () => {
  const link =
    "https://staging.aios.co.il/t/acme/recordings?recording=rec%28x%29";
  const raw = `## סיכום\n\nטקסט`;
  const embedded = `## סיכום\n\n[▶ הקלטת הפגישה](${link})\n\nטקסט`;
  assertEquals(stripSummaryPlaybackMarkdown(embedded), raw);
});

Deno.test(
  "stripSummaryPlaybackMarkdown drops bullets that only held playback",
  () => {
    const link = "https://staging.aios.co.il/t/acme/recordings?recording=rec-1";
    const raw = `- נקודה\n  - תת-נקודה`;
    const withBullets = `- [▶ הקלטת הפגישה](${link})\n- נקודה\n  - [▶ הקלטת הפגישה](${link})\n  - תת-נקודה`;
    assertEquals(stripSummaryPlaybackMarkdown(withBullets), raw);
  },
);

Deno.test(
  "stripSummaryPlaybackMarkdown keeps a line that is only a dash",
  () => {
    const raw = "```\na\n-\nb\n```";
    assertEquals(stripSummaryPlaybackMarkdown(raw), raw);
  },
);
