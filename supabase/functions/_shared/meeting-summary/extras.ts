// The short WhatsApp version and the task list of a meeting summary
// (aios#1769). Both come from the saved full summary, whichever model wrote it,
// so every summary path gets them the same way.
import { logAiUsage } from "../ai.ts";
import { jerusalemYmd } from "../calendarTimeZone.ts";
import type { DbClient } from "../supabase-clients.ts";
import { openAISummaryModel } from "./openai.ts";
import { parseSummaryExtras, type SummaryExtras } from "./extras-parse.ts";

export type { SummaryExtras, SummaryTask } from "./extras-parse.ts";

const OPENAI_CHAT_URL = "https://api.openai.com/v1/chat/completions";
const MAX_EXTRAS_TOKENS = 12_000;
// The extras are optional and the full summary waits for them, so a stalled
// request must not hold the save.
const EXTRAS_TIMEOUT_MS = 90_000;

export interface SummaryExtrasInput {
  apiKey: string;
  tenantId: string;
  summary: string;
  /** The meeting's date (YYYY-MM-DD), so "next Wednesday" resolves to a date. */
  meetingDate: string | null;
}

export const SUMMARY_EXTRAS_SYSTEM_PROMPT = `אתה מקבל סיכום מלא של פגישה עסקית בעברית. החזר JSON בלבד, לפי הסכמה, עם שני שדות:

short: סיכום קצר לשליחה בוואטסאפ, עד 900 תווים.
- בלי כותרת ובלי תאריך: הם נוספים בנפרד.
- פתח ב-3 עד 5 נקודות עיקריות, כל אחת בשורה שמתחילה ב-"• ".
- אחר כך "*החלטות:*" ונקודות, ואחריהן "*משימות:*" ונקודות בצורה "• משימה (אחראי, מועד)". אחראי או מועד שלא נאמרו לא נכתבים.
- סעיף בלי תוכן לא מופיע.
- עיצוב וואטסאפ בלבד: *מודגש* לכותרות הסעיפים. בלי #, בלי טבלאות ובלי קישורים.
- מספרים בספרות.

tasks: כל משימה או התחייבות לפעולה שמופיעה בסיכום, גם של הצד השני בפגישה.
- title: ניסוח קצר בציווי, עד 120 תווים.
- owner: השם כפי שמופיע בסיכום, או null.
- due_date: תאריך בפורמט YYYY-MM-DD רק כשהמועד נאמר במפורש או נגזר בוודאות מתאריך הפגישה (למשל "יום רביעי הקרוב"). אחרת null.
- due_text: המועד כפי שנאמר, או null.
- אל תמציא משימה, אחראי או מועד שאינם בסיכום.`;

const EXTRAS_SCHEMA = {
  name: "meeting_summary_extras",
  strict: true,
  schema: {
    type: "object",
    additionalProperties: false,
    required: ["short", "tasks"],
    properties: {
      short: { type: "string" },
      tasks: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["title", "owner", "due_date", "due_text"],
          properties: {
            title: { type: "string" },
            owner: { type: ["string", "null"] },
            due_date: { type: ["string", "null"] },
            due_text: { type: ["string", "null"] },
          },
        },
      },
    },
  },
};

/**
 * The short version and tasks of a recording's summary, or null when they
 * could not be made. A failure is logged and the full summary is still saved,
 * since the summary itself is the part a person cannot redo by hand.
 */
export async function summaryExtrasForRecording(
  admin: DbClient,
  tenantId: string,
  recordingId: string,
  summary: string,
): Promise<SummaryExtras | null> {
  try {
    // Platform key only: the integration-key fallback in resolveOpenAIKey() is
    // not tenant-scoped, and the extras are optional.
    const apiKey = Deno.env.get("OPENAI_API_KEY");
    if (!apiKey) {
      console.error(
        "[meeting-summary] no platform OpenAI key for summary extras",
        recordingId,
      );
      return null;
    }
    const { data: recording, error } = await admin
      .from("zoom_recordings")
      .select("start_time")
      .eq("tenant_id", tenantId)
      .eq("id", recordingId)
      .maybeSingle();
    if (error) {
      console.error(
        "[meeting-summary] meeting date lookup failed",
        recordingId,
        error.message,
      );
    }
    return await deriveSummaryExtras({
      apiKey,
      tenantId,
      summary,
      meetingDate:
        typeof recording?.start_time === "string"
          ? jerusalemYmd(new Date(recording.start_time))
          : null,
    });
  } catch (err) {
    console.error(
      "[meeting-summary] summary extras failed",
      recordingId,
      err instanceof Error ? err.message : err,
    );
    return null;
  }
}

/**
 * Asks the summary model for the short version and the tasks of a saved
 * summary. Throws on a provider error or a reply that is not valid extras.
 */
export async function deriveSummaryExtras(
  input: SummaryExtrasInput,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = EXTRAS_TIMEOUT_MS,
): Promise<SummaryExtras> {
  const model = openAISummaryModel();
  const res = await fetchImpl(OPENAI_CHAT_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${input.apiKey}`,
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(timeoutMs),
    body: JSON.stringify({
      model,
      reasoning_effort: "low",
      max_completion_tokens: MAX_EXTRAS_TOKENS,
      response_format: { type: "json_schema", json_schema: EXTRAS_SCHEMA },
      messages: [
        { role: "system", content: SUMMARY_EXTRAS_SYSTEM_PROMPT },
        { role: "user", content: buildExtrasUserPrompt(input) },
      ],
    }),
  });
  if (!res.ok) {
    const detail = (await res.text()).slice(0, 300);
    throw new Error(`OpenAI ${model} extras returned ${res.status}: ${detail}`);
  }

  const data = await res.json();
  logAiUsage({
    source: "meeting-summary-extras",
    model,
    tokens_in: data?.usage?.prompt_tokens ?? null,
    tokens_out: data?.usage?.completion_tokens ?? null,
    tenant_id: input.tenantId,
  });
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== "string") {
    throw new Error(`OpenAI ${model} returned no summary extras`);
  }
  return parseSummaryExtras(JSON.parse(content));
}

/** The user message: the meeting date, when known, and the full summary. */
function buildExtrasUserPrompt(input: SummaryExtrasInput): string {
  const date = input.meetingDate
    ? `תאריך הפגישה: ${input.meetingDate}\n\n`
    : "";
  return `${date}הסיכום המלא:\n${input.summary}`;
}
