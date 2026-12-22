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
import { entry, GROUP, history, message } from "./group-fixtures.ts";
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

Deno.test(
  "messages after a person's entry are read once the model answers again",
  async () => {
    const empty = { floor, groups: {} };
    const missed = await collectGroupUpdates(
      ctx(empty),
      sources([busy], [], [], null).fake,
    );
    // Then the campaigner logged the first message, and the group went on.
    const later = history([
      ...busy.messages,
      message("m5", "2026-11-01T11:00:00Z", "הבאנר החדש עלה לאוויר"),
      message("m6", "2026-11-01T11:05:00Z", "קיבלנו, נראה טוב מאוד"),
      message("m7", "2026-11-01T11:10:00Z", "נעצור את הקמפיין הישן"),
    ]);
    const { fake } = sources(
      [later],
      [entry("2026-11-01T10:00:00Z", "עדכנתי תקציב")],
    );
    const result = await collectGroupUpdates(ctx(missed.watermark), fake);
    // The draft starts at the first message the entry does not cover.
    assertEquals(
      result.candidates.map((c) => c.source_event_at),
      ["2026-11-01T11:00:00Z"],
    );
    assertEquals(result.watermark, {
      floor,
      groups: { [GROUP]: { at: "2026-11-01T11:10:00Z", id: "m7" } },
      read_lines: READ_LINES,
    });
  },
);
