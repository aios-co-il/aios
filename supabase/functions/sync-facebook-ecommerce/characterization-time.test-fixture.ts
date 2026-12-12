// Console and clock helpers for handler.characterization.test.ts.
/* eslint-disable @typescript-eslint/no-explicit-any */

/** Plain console arguments: an Error becomes its message, no stack. */
export function plain(args: Array<unknown>): Array<unknown> {
  return args.map((a) =>
    a instanceof Error
      ? `Error: ${a.message}`
      : JSON.parse(JSON.stringify(a ?? null)),
  );
}

const RealDate = Date;

/** Pins `new Date()` and `Date.now()` to `ms`; returns the restore. */
export function pinDate(ms: number): () => void {
  class PinnedDate extends RealDate {
    /** No arguments means the pinned time. */
    constructor(...args: Array<any>) {
      if (args.length) {
        super(...(args as [any]));
      } else {
        super(ms);
      }
    }

    /** The pinned time. */
    static override now() {
      return ms;
    }
  }
  (globalThis as any).Date = PinnedDate;
  return () => {
    (globalThis as any).Date = RealDate;
  };
}
