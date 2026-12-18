/** A scripted Meta templates backend for the templates panel's tests. */
export type TplAnswer =
  | { data: Record<string, unknown> | null }
  | { httpError: Record<string, unknown> | null }
  | { throws: string };

/** Answers per `<function>:<action>`, in order; the last one repeats. */
export type TplScript = Partial<Record<string, Array<TplAnswer>>>;

/** The backend's state for one flow. */
export const tpl = {
  script: {} as TplScript,
  calls: [] as Array<string>,
  seen: {} as Record<string, number>,
};

/** Starts a flow with `script`. */
export function resetTpl(script: TplScript): void {
  tpl.script = script;
  tpl.calls = [];
  tpl.seen = {};
}

/** The fake `supabase.functions.invoke`, recording every call. */
export async function fakeTplInvoke(
  name: string,
  options: { body: Record<string, unknown> },
): Promise<{ data: unknown; error: unknown }> {
  const body = { ...options.body };
  if (typeof body.file_base64 === "string") {
    body.file_base64 = `${body.file_base64.slice(0, 40)}…`;
  }
  tpl.calls.push(`${name} ${JSON.stringify(body)}`);
  const key = `${name}:${String(options.body.action ?? "send")}`;
  const answers = tpl.script[key] ?? [{ data: {} }];
  const n = tpl.seen[key] ?? 0;
  tpl.seen[key] = n + 1;
  const answer = answers[Math.min(n, answers.length - 1)];
  if ("throws" in answer) {
    throw new Error(answer.throws);
  }
  if ("httpError" in answer) {
    const context = new Response(
      answer.httpError === null ? "not json" : JSON.stringify(answer.httpError),
    );
    return {
      data: null,
      error: Object.assign(new Error("Edge Function returned a non-2xx"), {
        context,
      }),
    };
  }
  return { data: answer.data, error: null };
}

/** One template; `parts` are its components. */
function template(
  id: string,
  status: string,
  parts: Array<Record<string, unknown>>,
  extra: Record<string, unknown> = {},
) {
  return {
    id,
    name: `tpl_${id}`,
    status,
    category: id.endsWith("m") ? "MARKETING" : "UTILITY",
    language: "he",
    components: parts,
    ...extra,
  };
}

const BODY = { type: "BODY", text: "שלום {{1}}, נתראה {{2}}" };

/** Templates covering every status, header kind and send rule. */
export const TEMPLATES = [
  template("a", "APPROVED", [BODY, { type: "FOOTER", text: "f" }]),
  template("b", "APPROVED", [
    { type: "HEADER", format: "TEXT", text: "כותרת" },
    { type: "BODY", text: "בלי משתנים" },
  ]),
  template("c", "APPROVED", [
    { type: "HEADER", format: "TEXT", text: "היי {{1}}" },
    BODY,
  ]),
  template("d", "APPROVED", [{ type: "HEADER", format: "DOCUMENT" }, BODY]),
  template("e", "APPROVED", [{ type: "header", format: "image" }, BODY]),
  template("f", "APPROVED", [{ type: "HEADER", format: "VIDEO" }, BODY]),
  template("g", "APPROVED", [{ type: "HEADER", format: "LOCATION" }, BODY]),
  template("h", "APPROVED", [{ type: "HEADER" }, BODY]),
  template("i", "APPROVED", [{ type: "CAROUSEL" }, BODY]),
  template("j", "APPROVED", [BODY], { parameter_format: "named" }),
  template("k", "APPROVED", [{ type: "BODY", text: "שבור {{x}}" }]),
  template("l", "APPROVED", [{ type: "BODY", text: "פתוח {{ ו}}" }]),
  template("m", "PENDING", [BODY]),
  template("n", "REJECTED", [BODY], { rejected_reason: "INVALID_FORMAT" }),
  template("o", "PAUSED", []),
  template("p", "DISABLED", [BODY]),
  template("q", "IN_APPEAL", [BODY]),
  template("r", "APPROVED", [
    { type: "HEADER", format: "TEXT", text: "רע {{y}}" },
    BODY,
  ]),
  template("s", "APPROVED", [{ type: "BODY", text: "סוגר }} לבד" }]),
];
