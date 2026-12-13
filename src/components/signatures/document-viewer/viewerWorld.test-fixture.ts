/** Seeded props, a fake PDF document and held page renders for the signature document viewer's characterization test. */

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

type PdfState = {
  pdf: { numPages: number } | null;
  numPages: number;
  loading: boolean;
  error: string | null;
};

/** The run's state: randomness, the fake PDF hook's answer, held renders, the log and the stage size. */
export const world = {
  r: (() => 0) as () => number,
  log: [] as Array<string>,
  pdfState: { pdf: null, numPages: 0, loading: false, error: null } as PdfState,
  held: [] as Array<{ label: string; settle: (fail: boolean) => void }>,
  height: 0,
  width: 0,
  parentWidth: 0,
  observers: [] as Array<{ cb: () => void; on: boolean }>,
};

/** A seeded answer from `usePdfDocument`. */
export function seededPdfState(r: () => number): PdfState {
  const n = Math.floor(r() * 4);
  return {
    pdf: r() < 0.6 ? { numPages: n } : null,
    numPages: pick(r, [0, 1, 3]),
    loading: r() < 0.3,
    error: r() < 0.15 ? pick(r, ["pdf broke", ""]) : null,
  };
}

/** The fake `usePdfDocument`. */
export function fakeUsePdfDocument(url: string | null, enabled: boolean) {
  world.log.push(`usePdfDocument ${String(url)} ${String(enabled)}`);
  return world.pdfState;
}

/** The fake page render: settles now or is held until a step releases it. */
export function fakeRenderPage(
  pdf: { numPages: number },
  page: number,
  _canvas: unknown,
  width: number,
): Promise<void> {
  const label = `render ${pdf.numPages} ${page} ${width}`;
  world.log.push(label);
  const roll = world.r();
  if (roll < 0.3) {
    return Promise.resolve();
  }
  if (roll < 0.4) {
    return Promise.reject(pick(world.r, [new Error("bad page"), "str"]));
  }
  return new Promise((resolve, reject) => {
    world.held.push({
      label,
      settle: (fail) => (fail ? reject(new Error("late fail")) : resolve()),
    });
  });
}

export type ViewerProps = {
  fileUrl: string | null;
  mediaKind?: "pdf" | "image" | "other" | null;
  forcePdf?: boolean;
  page?: number;
  loading?: boolean;
  error?: string | null;
  className?: string;
};

/** Seeded viewer props. */
export function seededProps(r: () => number): ViewerProps {
  return {
    fileUrl: pick(r, [
      null,
      "https://x/doc.pdf",
      "https://x/a.png?t=1",
      "https://x/signature-documents/abc",
      "https://x/file.txt",
    ]),
    mediaKind: pick(r, [undefined, null, "pdf", "image", "other"]),
    forcePdf: pick(r, [undefined, false, true]),
    page: pick(r, [undefined, -1, 1, 2, 5]),
    loading: r() < 0.15,
    error: r() < 0.1 ? "outer error" : null,
    className: pick(r, [undefined, "", "border"]),
  };
}
