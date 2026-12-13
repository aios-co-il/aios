// The last-resort summary path: the chunked gpt-4o-mini completions.
import {
  buildSummaryUserPrompt,
  MEETING_SUMMARY_SYSTEM_PROMPT,
  prepareDetailedSummarySource,
} from "../meeting-summary-prompts.ts";

export interface SummaryInput {
  tenantId: string;
  transcript: string;
  recordingInfo: string;
  focusPrompt: string;
}

/**
 * The old gpt-4o-mini path: a long transcript gets a coverage pass first,
 * because one small-model completion that scans a long transcript and writes
 * the summary drops late agenda items and fills gaps.
 */
export async function summarizeChunked(
  openaiKey: string,
  input: SummaryInput,
): Promise<string> {
  const source = await prepareDetailedSummarySource(
    input.transcript,
    (systemPrompt, userPrompt, maxCompletionTokens) =>
      requestMeetingCompletion(
        openaiKey,
        systemPrompt,
        userPrompt,
        maxCompletionTokens,
      ),
  );

  return await requestMeetingCompletion(
    openaiKey,
    MEETING_SUMMARY_SYSTEM_PROMPT,
    buildSummaryUserPrompt(source, input.recordingInfo, input.focusPrompt),
    7_000,
  );
}

/** A provider error whose HTTP status the caller passes on to the client. */
export class AiHttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** One gpt-4o-mini completion; rate-limit and payment errors keep their HTTP status. */
async function requestMeetingCompletion(
  openaiKey: string,
  systemPrompt: string,
  userPrompt: string,
  maxCompletionTokens: number,
): Promise<string> {
  const aiResponse = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${openaiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      temperature: 0.1,
      max_completion_tokens: maxCompletionTokens,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    }),
  });

  if (!aiResponse.ok) {
    if (aiResponse.status === 429) {
      throw new AiHttpError(429, "חריגה ממגבלת בקשות, נסה שוב בעוד כמה דקות");
    }
    if (aiResponse.status === 402) {
      throw new AiHttpError(402, "נדרש תשלום - נא להוסיף קרדיטים");
    }
    const errText = await aiResponse.text();
    console.error("AI error:", aiResponse.status, errText);
    throw new Error("שגיאה ביצירת סיכום AI");
  }

  const aiData = await aiResponse.json();
  const content = aiData.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("לא התקבל סיכום מה-AI");
  }
  return content;
}
