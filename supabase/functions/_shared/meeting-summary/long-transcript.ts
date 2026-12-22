/** Long transcripts: split into chunks and extract facts before the final summary. */
export const LONG_TRANSCRIPT_THRESHOLD = 18_000;
export const TRANSCRIPT_CHUNK_SIZE = 14_000;

/**
 * When a transcript is longer than this, dispatch skips Cursor and callers use
 * OpenRouter or the platform OpenAI long-context model (`MEETING_SUMMARY_SKIP_CURSOR_CHARS`
 * overrides; otherwise `LONG_TRANSCRIPT_THRESHOLD`).
 */
export function meetingSummarySkipCursorThreshold(): number {
  const raw = Deno.env.get("MEETING_SUMMARY_SKIP_CURSOR_CHARS")?.trim();
  if (raw) {
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed > 0) {
      return parsed;
    }
  }
  return LONG_TRANSCRIPT_THRESHOLD;
}

export function shouldSkipCursorDispatch(
  transcript: string | undefined,
): boolean {
  return (transcript ?? "").length > meetingSummarySkipCursorThreshold();
}

export function buildExtractionSystemPrompt(
  chunkNumber: number,
  totalChunks: number,
): string {
  return `אתה מבצע שלב חילוץ עובדות מתוך חלק ${chunkNumber} מתוך ${totalChunks} של תמלול פגישה. אל תסכם באופן כללי ואל תדלג על פרטים אופרטיביים.

חלץ בעברית, בנקודות מפורטות:
1. כל נושא מהותי והפרטים הקונקרטיים שנאמרו עליו.
2. סטטוס נוכחי של כל פריט, קמפיין, מוצר או תהליך שהוזכר.
3. כל החלטה מפורשת, בנפרד מהצעה או דעה.
4. כל משימה או התחייבות, עם אחראי ודדליין רק אם נאמרו במפורש.
5. כל שאלה פתוחה, התלבטות, בדיקה או תלות בחומרים.
6. מספרים, תאריכים, שמות ויעדים כפי שנאמרו.
7. עד שני ציטוטים מילוליים חשובים, עם דובר וחותמת זמן אם קיימת.

אל תמציא מידע, אל תסיק דדליין מתאריך אחר ואל תפתור סתירות. כשיש תיקון בתוך השיחה, תעד את התיקון. הפלט ישמש לסיכום סופי ולכן עדיף לכלול פרט מהותי מאשר לקצר.`;
}

export function splitTranscript(
  transcript: string,
  maxChars = TRANSCRIPT_CHUNK_SIZE,
): Array<string> {
  if (transcript.length <= maxChars) {
    return [transcript];
  }

  const lines = transcript.split("\n");
  const chunks: Array<string> = [];
  let current: Array<string> = [];
  let currentLength = 0;

  const flush = () => {
    if (current.length === 0) {
      return;
    }
    chunks.push(current.join("\n"));
    current = [];
    currentLength = 0;
  };

  for (const line of lines) {
    const additions = line.length + (current.length > 0 ? 1 : 0);
    if (current.length > 0 && currentLength + additions > maxChars) {
      flush();
    }

    if (line.length <= maxChars) {
      current.push(line);
      currentLength += line.length + (current.length > 1 ? 1 : 0);
      continue;
    }

    flush();
    for (let offset = 0; offset < line.length; offset += maxChars) {
      chunks.push(line.slice(offset, offset + maxChars));
    }
  }

  flush();
  return chunks;
}

export type SummaryCompletion = (
  systemPrompt: string,
  userPrompt: string,
  maxCompletionTokens: number,
) => Promise<string>;

export async function prepareDetailedSummarySource(
  transcript: string,
  complete: SummaryCompletion,
): Promise<string> {
  if (transcript.length <= LONG_TRANSCRIPT_THRESHOLD) {
    return transcript;
  }

  const chunks = splitTranscript(transcript);
  const extractedChunks = await Promise.all(
    chunks.map((chunk, index) =>
      complete(
        buildExtractionSystemPrompt(index + 1, chunks.length),
        `חלק ${index + 1} מתוך ${chunks.length}:\n\n${chunk}`,
        4_000,
      ),
    ),
  );

  return extractedChunks
    .map((notes, index) => `### ממצאים מחלק ${index + 1}\n${notes}`)
    .join("\n\n");
}
