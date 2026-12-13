/** A seeded signing link, document and backend answers for the signing page's characterization test. */
import { pick, rng } from "./signRng.test-fixture";

export { pick, rng };

type R = () => number;
type Row = Record<string, unknown>;

/** Everything the fakes and spies saw in one run, in order. */
export const out = { log: [] as Array<string> };

export type SignWorld = {
  token: string;
  load: "ok" | "dataError" | "thrown" | "noRecipient";
  recipient: Row;
  fileUrl: string | null;
  fileError: string | undefined;
  numPages: number;
  height: number;
  submit: Array<"ok" | "notOk" | "code" | "context">;
};

/** The world the fakes answer from. */
export const state = { world: null as unknown as SignWorld, submits: 0 };

const TYPES = [
  "signature",
  "signature_stamp",
  "text",
  "full_name",
  "phone",
  "email",
  "number",
  "address",
  "date",
  "id_number",
];

function seededField(r: R, i: number): Row {
  const type = pick(r, TYPES);
  return {
    id: `f-${i}`,
    type,
    label: pick(r, ["", `שדה ${i}`]),
    position: {
      x: 5 + i,
      y: 10 * i,
      width: 20,
      height: pick(r, [3, 6, 12]),
      ...(r() < 0.7 ? { page: pick(r, [1, 1, 2]) } : {}),
    },
    ...(r() < 0.7 ? { required: r() < 0.6 } : {}),
    ...(r() < 0.8 ? { recipient_index: r() < 0.85 ? 0 : 1 } : {}),
  };
}

function seededRecipient(r: R): Row {
  const fileUrl = pick(r, [null, "t/doc.pdf", "t/scan.PNG", "t/x.pdf?v=1"]);
  const fields = Array.from({ length: Math.floor(r() * 7) }, (_, i) =>
    seededField(r, i),
  );
  return {
    id: "rc-1",
    name: pick(r, ["דנה", "Ron"]),
    status: r() < 0.9 ? "pending" : pick(r, ["signed", "declined", "pending"]),
    sign_order: pick(r, [1, 1, 2]),
    signature_position:
      r() < 0.4
        ? { x: 10, y: 80, width: 30, height: 8, page: pick(r, [1, 2]) }
        : null,
    field_values: r() < 0.3 ? { "f-0": "קיים", "f-2": "x" } : null,
    ...(r() < 0.4
      ? { business_stamp: { name: pick(r, [null, "אקמה"]), company_id: "514" } }
      : {}),
    signature_documents: {
      title: "הסכם",
      status:
        r() < 0.9
          ? pick(r, ["pending", "partially_signed"])
          : pick(r, ["cancelled", "completed"]),
      file_url: fileUrl,
      content: fileUrl ? null : "תוכן המסמך\nשורה 2",
      document_type: pick(r, ["uploaded", "template"]),
      document_fields: r() < 0.05 ? "broken" : fields,
    },
  };
}

/** The seeded world for one run. */
export function seededWorld(r: R): SignWorld {
  return {
    token: r() < 0.93 ? "0b5e2a6c-1f1d-4c39-9d7e-2f6a3c4b5d6e" : "not-a-uuid",
    load:
      r() < 0.9
        ? "ok"
        : pick(r, ["dataError", "thrown", "noRecipient"] as const),
    recipient: seededRecipient(r),
    fileUrl: r() < 0.85 ? "https://files.test/doc" : null,
    fileError: r() < 0.5 ? undefined : "הקובץ נמחק",
    numPages: pick(r, [1, 2, 3]),
    height: pick(r, [400, 700, 1100]),
    submit: Array.from({ length: 4 }, () =>
      pick(r, ["ok", "ok", "notOk", "code", "context"] as const),
    ),
  };
}

function loadAnswer() {
  const w = state.world;
  if (w.load === "dataError") {
    return { data: { error: "not_found_or_already_signed" }, error: null };
  }
  if (w.load === "thrown") {
    return { data: null, error: new Error("edge down") };
  }
  const recipient = w.load === "noRecipient" ? null : w.recipient;
  return {
    data: { recipient, fileUrl: w.fileUrl, fileError: w.fileError },
    error: null,
  };
}

function submitAnswer() {
  const kind = state.world.submit[state.submits++ % 4];
  if (kind === "ok") {
    return { data: { ok: true }, error: null };
  }
  if (kind === "notOk") {
    return { data: { ok: false }, error: null };
  }
  if (kind === "code") {
    return { data: { error: "missing_required_field" }, error: null };
  }
  const context = new Response(JSON.stringify({ error: "invalid_signature" }));
  return { data: null, error: Object.assign(new Error("400"), { context }) };
}

/** The fake edge function client. */
export const fakeFunctions = {
  async invoke(name: string, options: { body: unknown }) {
    out.log.push(`invoke ${name} ${JSON.stringify(options.body)}`);
    return name === "get-signature-document" ? loadAnswer() : submitAnswer();
  },
};
