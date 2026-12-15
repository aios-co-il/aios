/**
 * Seeded Maskyoo CDR rows for the sync-maskyoo-cdr characterization test:
 * every call status, phone shape and duration, with and without a unique id.
 */
import { pick } from "../_shared/testing/seeded.ts";

export const PHONES = [
  "972521112222",
  "0521112222",
  "+972-53-123-4567",
  "035550000",
  "",
  null,
];

/** One CDR row as Maskyoo's cdr_query returns it. */
export function cdrRow(rnd: () => number, i: number): Record<string, unknown> {
  return {
    cdr_uniqueid: rnd() < 0.1 ? pick(rnd, [null, ""]) : `u-${i % 4}`,
    cdr_ani: pick(rnd, PHONES),
    cdr_ddi: pick(rnd, PHONES),
    call_duration: pick(rnd, [null, "", "0", "42", "17.9", "x"]),
    call_status: pick(rnd, [
      "ANSWERED",
      "NO ANSWER",
      "BUSY",
      "FAILED",
      "CONGESTION",
      undefined,
    ]),
    user_name: pick(rnd, [null, "דנה"]),
    user_phone: pick(rnd, [null, "0509990000"]),
  };
}

/** What cdr_query answers: rows, an empty or odd body, or an error. */
export function cdrAnswer(rnd: () => number): () => Response {
  const roll = rnd();
  if (roll < 0.08) {
    return () => new Response("<html>down</html>", { status: 503 });
  }
  if (roll < 0.14) {
    return () => Response.json({ error: "bad sql" }, { status: 400 });
  }
  if (roll < 0.2) {
    return () => new Response("not json", { status: 200 });
  }
  if (roll < 0.25) {
    return () => Response.json({ result: "none" });
  }
  const rows = Array.from({ length: Math.floor(rnd() * 6) }, (_, i) =>
    cdrRow(rnd, i),
  );
  return () => Response.json({ result: rows });
}
