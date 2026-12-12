/** Seeded recordings, backend answers and held requests for the summary viewer's characterization test. */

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

type R = () => number;

/** Everything the fakes saw in one run, in order, plus requests waiting for a release step. */
export const out = {
  log: [] as Array<string>,
  held: [] as Array<() => void>,
};

/** What the fakes answer in this run. */
export const world = {
  updateError: null as string | null,
  holdUpdate: false,
  openFails: false,
  regenPending: false,
  regenerated: null as ((summary: string) => void) | null,
};

/** One seeded recording. */
export function seededRecording(r: R, n: number) {
  return {
    id: `rec-${n % 3}`,
    meeting_topic: pick(r, [null, "", "פגישת היכרות"]),
    start_time: pick(r, [null, "2026-12-03T10:00:00Z", "2026-11-30T23:30:00Z"]),
    client_id: pick(r, [null, "c-1"]),
    summary_md: pick(r, [null, "", "## תקציר\nשורה", "טקסט"]),
    summary_file_url: pick(r, [null, "https://files.test/a.docx"]),
  };
}

/** The seeded dialog props and backend behaviour for one run. */
export function seededProps(r: R, n: number) {
  world.updateError = pick(r, [null, null, "denied", ""]);
  world.holdUpdate = r() < 0.4;
  world.openFails = r() < 0.3;
  world.regenPending = r() < 0.2;
  return {
    open: r() < 0.85,
    recording: seededRecording(r, n),
    recordingIds: pick(r, [undefined, [], ["rec-0", "rec-9"]]),
    hasSaved: r() < 0.6,
  };
}
