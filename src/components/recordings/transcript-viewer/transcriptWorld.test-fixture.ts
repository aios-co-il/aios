/** Seeded recordings, a fake summary hook and download spies for the transcript viewer's characterization test. */

/** A small seeded PRNG (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Picks one item of `list`. */
export function pick<T>(r: () => number, list: ReadonlyArray<T>): T {
  return list[Math.floor(r() * list.length)];
}

/** The run's log and the summary hook's pending state. */
export const world = { log: [] as Array<string>, pending: false };

/** The fake `useRegenerateRecordingSummary`: logs its options. */
export function fakeUseRegenerate(options: {
  tenantId: string;
  recordingIds: Array<string>;
  onRegenerated?: (md: string) => void;
}) {
  world.log.push(
    `regenerate hook ${options.tenantId} ${options.recordingIds.join(",")} ${typeof options.onRegenerated}`,
  );
  return {
    isPending: world.pending,
    mutate: () => {
      world.log.push("regenerate");
      options.onRegenerated?.("md");
    },
  };
}

const LINES = [
  "[00:01] דנה: שלום",
  "[00:05] Avi:  מה נשמע",
  "[00:09] דנה: הכל טוב",
  "[00:12] דנה : שוב",
  "no speaker line",
  "[bad] : empty",
  "",
  "   ",
];

/** A seeded recording, sometimes without topic, date or transcript. */
export function seededRecording(r: () => number) {
  const n = Math.floor(r() * 6);
  return {
    id: pick(r, [undefined, "rec-1"]),
    meeting_topic: pick(r, [
      null,
      "",
      "Sync: Q4/plan*?",
      "a|b",
      "פגישה   עם\tלקוח",
    ]),
    start_time: pick(r, [null, "2026-12-12T10:30:00", "2026-01-02T23:59:00"]),
    transcription: pick(r, [
      null,
      "",
      "   ",
      Array.from({ length: n }, () => pick(r, LINES)).join("\n"),
    ]),
  };
}
