import { assertEquals } from "jsr:@std/assert@1";
import { collectGroupUpdates } from "./collector.ts";
import {
  ANSWER,
  busy,
  ctx,
  floor,
  READ_LINES,
  sources,
} from "./collector-fixtures.ts";
import { GROUP } from "./group-fixtures.ts";
import type { LiveDraft } from "./live-drafts.ts";

Deno.test(
  "a draft of older rules is read again before it is let go",
  async () => {
    // Its messages are behind the watermark, as after the run that drafted it.
    const read = {
      floor,
      groups: { [GROUP]: { at: "2026-11-01T09:30:00Z", id: "m4" } },
      read_lines: READ_LINES,
    };
    const [current] = (
      await collectGroupUpdates(
        ctx({ floor, groups: {} }),
        sources([busy]).fake,
      )
    ).candidates;
    const old: LiveDraft = {
      candidate: { ...current, summary_he: "ישן" },
      from: "2026-11-01T08:00:00Z",
      to: "2026-11-01T09:30:00Z",
      groupId: GROUP,
      outdated: true,
    };
    const quiet = JSON.stringify({ ...ANSWER, material: false });
    const cases: Array<[string | null, Array<string>]> = [
      [JSON.stringify(ANSWER), [current.summary_he]],
      [quiet, []],
      // No model: it waits, and so does its group's second reading.
      [null, ["ישן"]],
    ];
    for (const [answer, summaries] of cases) {
      const result = await collectGroupUpdates(
        ctx(read),
        sources([busy], [], [old], answer).fake,
      );
      assertEquals(
        result.candidates.map((c) => c.summary_he),
        summaries,
      );
      assertEquals(result.watermark, read);
    }
  },
);
