/** Seeded forms, captures and delivery results with logging fakes for the report send characterization test. */
import { pick } from "@/components/tasks/backlog-panel/backlogWorld.test-fixture";
export {
  pick,
  rng,
} from "@/components/tasks/backlog-panel/backlogWorld.test-fixture";

/** The run's log and the seeded outcomes the fakes hand out. */
export const world = {
  log: [] as Array<string>,
  captureFails: false as false | "error" | "string",
  results: [] as Array<Record<string, unknown>>,
};

/** Appends one line to the run's log. */
export function log(line: string): void {
  world.log.push(line);
}

/** JSON with functions and blobs named. */
export function show(v: unknown): string {
  return JSON.stringify(v, (_k, x: unknown) => {
    if (typeof x === "function") {
      return "fn";
    }
    if (x instanceof Blob) {
      return `Blob(${x.size},${x.type})`;
    }
    return x;
  });
}

/** A seeded send form as the card shows it. */
export function seededForm(r: () => number): Record<string, unknown> {
  return {
    contactsFailed: r() < 0.04,
    ready: r() > 0.04,
    sendWhatsApp: pick(r, [true, true, false]),
    sendEmail: pick(r, [true, false, false]),
    hasGroup: pick(r, [true, false]),
    groupId: pick(r, [null, "g1", "g2"]),
    phone: pick(r, ["", "0501234567", null]),
    emailRecipients: pick(r, [[], ["a@x.co"], ["a@x.co", "b@y.co"]]),
    waSender: { pick: pick(r, ["david", { lineId: "l1" }, null]) },
    subject: pick(r, ["", "נושא", "Report"]),
    emailSender: pick(r, [null, "me@x.co", { account: "acc" }]),
    message: pick(r, ["", "שלום", "hi\nthere"]),
  };
}

/** Seeds the capture outcome and the per-channel delivery results. */
export function seedOutcomes(r: () => number): void {
  world.captureFails = pick(r, [false, false, false, "error", "string"]);
  world.results = Array.from({ length: Math.floor(r() * 3) }, (_, i) => ({
    channel: pick(r, ["whatsapp", "email"]),
    ok: pick(r, [true, false]),
    error: pick(r, [undefined, `err${i}`]),
  }));
}
